import { blobToDataUrl, downloadJSON, makeBackup, type BackupFile } from './backup'
import { db } from './db'
import type { DataState } from './data'
import type { AppSettings } from './types'
import { today } from './utils'

export async function buildBackupFromState(data: DataState, settings: AppSettings) {
  const files: BackupFile[] = []
  for (const file of await db.files.toArray()) {
    try {
      files.push({
        id: file.id,
        name: file.name,
        type: file.type,
        size: file.size,
        data: await blobToDataUrl(file.blob),
      })
    } catch {
      /* a file that cannot be read is left out rather than breaking the backup */
    }
  }
  const backup = makeBackup(data, settings, files)
  downloadJSON(backup, `campus-os-backup-${today()}.json`)
}
