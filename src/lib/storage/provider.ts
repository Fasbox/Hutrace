import { clientEnv } from '@/lib/env'
import { getSupabaseClient } from '@/lib/supabase/client'

export interface FileStorage {
  upload: (path: string, file: Blob, mime: string, signal?: AbortSignal) => Promise<void>
  download: (path: string, signal?: AbortSignal) => Promise<Blob>
  removeOrphan: (path: string) => Promise<void>
}

const bucket = 'private-files'

export const fileStorage: FileStorage = {
  async upload(path, file, mime, signal) {
    const { data } = await getSupabaseClient().auth.getSession()
    if (!data.session || !clientEnv.VITE_SUPABASE_URL || !clientEnv.VITE_SUPABASE_PUBLISHABLE_KEY) {
      throw new Error('Vuelve a iniciar sesión para subir el archivo.')
    }
    const encoded = path.split('/').map(encodeURIComponent).join('/')
    const response = await fetch(clientEnv.VITE_SUPABASE_URL + '/storage/v1/object/' + bucket + '/' + encoded, {
      method: 'POST',
      headers: {
        apikey: clientEnv.VITE_SUPABASE_PUBLISHABLE_KEY,
        Authorization: 'Bearer ' + data.session.access_token,
        'Content-Type': mime,
        'x-upsert': 'false',
        'cache-control': 'max-age=0',
      },
      body: file,
      ...(signal ? { signal } : {}),
    })
    if (!response.ok) throw new Error('No pudimos subir el archivo.')
  },
  async download(path, signal) {
    const { data, error } = await getSupabaseClient().storage.from(bucket).download(path, {}, { ...(signal ? { signal } : {}), cache: 'no-store' })
    if (error || !data) throw new Error('El archivo no está disponible.')
    return data
  },
  async removeOrphan(path) {
    const { error } = await getSupabaseClient().storage.from(bucket).remove([path])
    if (error) throw new Error('No pudimos limpiar la carga interrumpida.')
  },
}
