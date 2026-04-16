import { supabase } from './supabase';

/** Upload image locale vers le bucket Supabase, retourne URL publique. */
export async function uploadImageToBucket(
  bucket: string,
  path: string,
  localUri: string
): Promise<{ url: string | null; error?: string }> {
  if (!supabase) return { url: null, error: 'Supabase non configuré.' };
  try {
    const res = await fetch(localUri);
    const blob = await res.blob();
    const ext = localUri.split('.').pop()?.toLowerCase();
    const contentType =
      ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
    const { error } = await supabase.storage.from(bucket).upload(path, blob, {
      contentType,
      upsert: true,
    });
    if (error) return { url: null, error: error.message };
    const { data } = supabase.storage.from(bucket).getPublicUrl(path);
    return { url: data.publicUrl };
  } catch (e) {
    return { url: null, error: e instanceof Error ? e.message : 'Upload échoué.' };
  }
}
