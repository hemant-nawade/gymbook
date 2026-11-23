import { supabase } from './supabase'

/** Shrink a picked photo to a square 480px JPEG (keeps uploads small and fast on mobile data). */
export async function squareJpeg(file: File, size = 480): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url })
    const s = Math.min(img.width, img.height)
    const c = document.createElement('canvas'); c.width = size; c.height = size
    c.getContext('2d')!.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size)
    return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not read photo'))), 'image/jpeg', 0.85))
  } finally { URL.revokeObjectURL(url) }
}

/** Upload to storage bucket member-photos/<gym>/<member>.jpg and save the public URL on the member. */
export async function uploadMemberPhoto(gymId: string, memberId: string, file: File): Promise<string> {
  const blob = await squareJpeg(file)
  const path = `${gymId}/${memberId}.jpg`
  const { error } = await supabase.storage.from('member-photos').upload(path, blob, { upsert: true, contentType: 'image/jpeg', cacheControl: '3600' })
  if (error) throw new Error(/bucket/i.test(error.message) ? 'Photo storage not set up — run schema_v2.sql in Supabase.' : error.message)
  const url = supabase.storage.from('member-photos').getPublicUrl(path).data.publicUrl + `?v=${Date.now()}`
  const { error: e2 } = await supabase.from('members').update({ photo_url: url }).eq('id', memberId)
  if (e2) throw e2
  return url
}
