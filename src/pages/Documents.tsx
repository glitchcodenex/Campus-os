import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, ExternalLink, FileText, HardDriveDownload, Info, Trash, Upload } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  Field,
  IconButton,
  Input,
  Modal,
  PageHeader,
  Progress,
  SearchInput,
  Select,
  Tabs,
  Textarea,
} from '../components/ui'
import { db } from '../lib/db'
import { downloadBlob } from '../lib/backup'
import type { PageProps } from '../lib/router'
import { useApp } from '../lib/store'
import type { DocumentCategory } from '../lib/types'
import { fmtBytes, fmtDate, today, uid } from '../lib/utils'

const CATEGORIES: DocumentCategory[] = [
  'Assignments',
  'Learning Records',
  'Lecture Notes',
  'Study Materials',
  'Certificates',
  'Project Documentation',
  'Examination Materials',
  'Other Documents',
]

const MAX_SIZE = 10 * 1024 * 1024

export function DocumentsPage({ navigate }: PageProps) {
  const { data, add, remove } = useApp()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState({
    name: '',
    category: 'Lecture Notes' as DocumentCategory,
    subjectId: '',
    notes: '',
    link: '',
    date: today(),
  })
  const [file, setFile] = useState<File | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [quota, setQuota] = useState<{ usage: number; quota: number } | null>(null)
  const [message, setMessage] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const documents = useMemo(() => {
    const q = query.trim().toLowerCase()
    return [...data.documents]
      .filter((doc) => {
        if (q && !`${doc.name} ${doc.notes ?? ''}`.toLowerCase().includes(q)) return false
        if (category && doc.category !== category) return false
        return true
      })
      .sort((a, b) => b.createdAt - a.createdAt)
  }, [data.documents, query, category])

  const usedBytes = data.documents.reduce((sum, doc) => sum + doc.size, 0)

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return
    let alive = true
    navigator.storage.estimate().then((estimate) => {
      if (alive) setQuota({ usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 })
    })
    return () => {
      alive = false
    }
  }, [data.documents.length])

  const openCreate = () => {
    setForm({ name: '', category: 'Lecture Notes', subjectId: '', notes: '', link: '', date: today() })
    setFile(null)
    setErrors({})
    setMessage('')
    setModalOpen(true)
  }

  const onPickFile = (picked: File | null) => {
    if (!picked) return
    if (picked.size > MAX_SIZE) {
      setErrors({ file: `“${picked.name}” is ${fmtBytes(picked.size)}. The limit is 10 MB per file.` })
      setFile(null)
      return
    }
    setErrors({ ...errors, file: '' })
    setFile(picked)
    setForm((prev) => ({ ...prev, name: prev.name || picked.name }))
  }

  const upload = async () => {
    const next: Record<string, string> = {}
    if (!form.name.trim()) next.name = 'Give the document a name.'
    if (!file && !form.link.trim()) next.file = 'Choose a file or paste a link.'
    if (form.link.trim() && !/^https?:\/\//i.test(form.link.trim())) next.link = 'Links must start with http:// or https://'
    setErrors(next)
    if (Object.keys(next).length) return
    setSaving(true)
    try {
      let fileId: string | undefined
      if (file) {
        if (file.size > MAX_SIZE) {
          setErrors({ file: 'This file is larger than 10 MB.' })
          setSaving(false)
          return
        }
        fileId = uid()
        await db.files.put({
          id: fileId,
          name: file.name,
          type: file.type || 'application/octet-stream',
          size: file.size,
          blob: file,
          createdAt: Date.now(),
        })
      }
      await add('documents', {
        name: form.name.trim(),
        category: form.category,
        subjectId: form.subjectId || undefined,
        notes: form.notes.trim() || undefined,
        link: form.link.trim() || undefined,
        fileId,
        size: file?.size ?? 0,
        mime: file?.type || (form.link ? 'link' : 'unknown'),
      })
      setModalOpen(false)
    } catch {
      setErrors({ file: 'The file could not be saved. Browser storage may be full.' })
    } finally {
      setSaving(false)
    }
  }

  const openDocument = async (fileId: string) => {
    const stored = await db.files.get(fileId)
    if (!stored) {
      setMessage('The stored file is missing. Re-upload it or restore a backup.')
      return
    }
    const url = URL.createObjectURL(stored.blob)
    window.open(url, '_blank')
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  const download = async (fileId: string, name: string) => {
    const stored = await db.files.get(fileId)
    if (!stored) {
      setMessage('The stored file is missing.')
      return
    }
    downloadBlob(stored.blob, name)
  }

  const confirmDelete = async () => {
    if (!deleteId) return
    const doc = data.documents.find((d) => d.id === deleteId)
    if (doc?.fileId) await db.files.delete(doc.fileId)
    await remove('documents', deleteId)
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        title="Document Vault"
        subtitle="Files are stored in your browser with IndexedDB. Limit: 10 MB per file."
        crumbs={[{ label: 'Dashboard', to: 'overview' }, { label: 'Document Vault' }]}
        navigate={navigate}
        actions={
          <Button variant="primary" size="sm" icon={Upload} onClick={openCreate}>
            Upload document
          </Button>
        }
      />

      <div className="grid gap-3 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader icon={HardDriveDownload} title="Storage used by documents" subtitle={`${data.documents.length} documents`} />
          <div className="space-y-2 p-4">
            <Progress value={quota?.quota ? (quota.usage / quota.quota) * 100 : 0} tone="accent" showLabel />
            <p className="text-[11px] text-muted">
              {fmtBytes(usedBytes)} in documents
              {quota?.quota ? ` · ${fmtBytes(quota.usage)} of about ${fmtBytes(quota.quota)} browser storage in use` : ''}
            </p>
            <p className="text-[10px] text-faint">
              Storage limits differ per browser. If an upload fails, export a backup and remove large files.
            </p>
          </div>
        </Card>
        <Card>
          <CardHeader icon={Info} title="Where files live" />
          <div className="p-4 text-[11px] leading-relaxed text-muted">
            Uploaded files never leave this device. They are stored as blobs in IndexedDB and are included in JSON
            backups. Links are stored as references only.
          </div>
        </Card>
      </div>

      {message && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-warn/30 bg-warn/10 px-3 py-2 text-[11px] text-warn">
          {message}
          <button type="button" onClick={() => setMessage('')} className="text-[10px] underline">
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          items={[{ key: '', label: 'All', count: data.documents.length }, ...CATEGORIES.slice(0, 4).map((c) => ({ key: c, label: c }))]}
          value={category}
          onChange={setCategory}
        />
        <div className="flex flex-wrap gap-2">
          <SearchInput value={query} onChange={setQuery} placeholder="Search documents…" className="flex-1 sm:w-56" />
          <Select value={category} onChange={(e) => setCategory(e.target.value)} className="w-44">
            <option value="">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {data.documents.length === 0 ? (
        <Card>
          <EmptyState
            icon={FileText}
            title="No documents stored"
            body="Upload lecture notes, assignment PDFs, certificates or project documentation. Files stay on this device."
            action={
              <Button variant="primary" size="sm" icon={Upload} onClick={openCreate}>
                Upload a document
              </Button>
            }
          />
        </Card>
      ) : documents.length === 0 ? (
        <Card>
          <EmptyState icon={FileText} title="No documents match" body="Change the filters to see your other documents." />
        </Card>
      ) : (
        <Card>
          <CardHeader title={`${documents.length} document${documents.length === 1 ? '' : 's'}`} subtitle="Newest first" />
          <ul className="divide-y divide-line">
            {documents.map((doc) => (
              <li key={doc.id} className="flex flex-wrap items-center gap-2 px-3 py-3 sm:flex-nowrap sm:px-4">
                <span className="rounded-lg border border-line bg-surface-2 p-1.5 text-accent">
                  <FileText size={14} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">{doc.name}</p>
                  <p className="truncate text-[11px] text-faint">
                    {[
                      doc.category,
                      data.subjects.find((s) => s.id === doc.subjectId)?.name,
                      doc.size ? fmtBytes(doc.size) : doc.link ? 'External link' : null,
                      fmtDate(new Date(doc.createdAt).toLocaleDateString('en-CA')),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <Badge tone="neutral">{doc.category}</Badge>
                <div className="flex items-center">
                  {doc.fileId && (
                    <>
                      <IconButton label="Open document" onClick={() => void openDocument(doc.fileId!)}>
                        <ExternalLink size={14} />
                      </IconButton>
                      <IconButton label="Download document" onClick={() => void download(doc.fileId!, doc.name)}>
                        <Download size={14} />
                      </IconButton>
                    </>
                  )}
                  {doc.link && (
                    <a
                      href={doc.link}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg"
                      aria-label="Open link"
                    >
                      <ExternalLink size={14} />
                    </a>
                  )}
                  <IconButton label="Delete document" onClick={() => setDeleteId(doc.id)}>
                    <Trash size={14} />
                  </IconButton>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Upload document"
        description="Files up to 10 MB are stored locally in IndexedDB."
        footer={
          <>
            <Button onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" icon={Upload} disabled={saving} onClick={() => void upload()}>
              {saving ? 'Saving…' : 'Save document'}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Document name" required error={errors.name} className="sm:col-span-2">
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Unit 3 lecture notes" />
          </Field>
          <Field label="Category" required>
            <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as DocumentCategory })}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Subject">
            <Select value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
              <option value="">No subject</option>
              {data.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="sm:col-span-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="flex w-full flex-col items-center gap-1.5 rounded-xl border border-dashed border-line-strong bg-surface-2 px-4 py-6 text-center transition-colors hover:border-accent/50"
            >
              <Upload size={18} className="text-accent" />
              <span className="text-xs text-fg">{file ? file.name : 'Choose a file from this device'}</span>
              <span className="text-[10px] text-faint">
                {file ? `${fmtBytes(file.size)} selected` : 'PDF, image, document or text · maximum 10 MB'}
              </span>
            </button>
            <input
              ref={inputRef}
              type="file"
              className="hidden"
              onChange={(e) => onPickFile(e.target.files?.[0] ?? null)}
            />
            {errors.file && <p className="mt-1 text-[11px] text-bad">{errors.file}</p>}
          </div>
          <Field label="Or link to an external file" error={errors.link} className="sm:col-span-2" hint="Useful for large files in cloud storage.">
            <Input value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} placeholder="https://drive.google.com/…" />
          </Field>
          <Field label="Notes" className="sm:col-span-2">
            <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete this document?"
        body="The stored file and its record will be removed from this browser. This cannot be undone."
        onClose={() => setDeleteId(null)}
        onConfirm={() => void confirmDelete()}
      />

      {data.documents.length > 0 && (
        <p className="flex items-center gap-1.5 text-[11px] text-faint">
          <Info size={12} /> Documents are included in JSON backups. Large vaults make larger backups.
        </p>
      )}
    </div>
  )
}
