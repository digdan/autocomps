import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import type { LocalMedia } from './db';

export const MAX_MEDIA = 8;
/** Long edge for photos sent to the AI: enough to read labels and model numbers. */
const MAX_IMAGE_EDGE = 1600;
const MAX_VIDEO_SECONDS = 30;
let photoCounter = 0;

export type PickSource = 'camera-photo' | 'camera-video' | 'library';

/** Opens the camera or library and returns the picked items, photos already shrunk. */
export async function pickMedia(source: PickSource, remaining: number): Promise<LocalMedia[]> {
  if (remaining <= 0) return [];
  let result: ImagePicker.ImagePickerResult;
  if (source === 'library') {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) throw new Error('Allow photo access in Settings to add photos.');
    result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 1,
      videoMaxDuration: MAX_VIDEO_SECONDS,
    });
  } else {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('Allow camera access in Settings to take photos.');
    result = await ImagePicker.launchCameraAsync({
      mediaTypes: source === 'camera-video' ? ['videos'] : ['images'],
      quality: 1,
      videoMaxDuration: MAX_VIDEO_SECONDS,
    });
  }
  if (result.canceled) return [];

  const picked: LocalMedia[] = [];
  for (const asset of result.assets.slice(0, remaining)) {
    if (asset.type === 'video' || asset.type === 'pairedVideo') {
      picked.push({
        uri: asset.uri,
        kind: 'video',
        mimeType: asset.mimeType || 'video/mp4',
        fileName: asset.fileName || `video-${Date.now()}.mp4`,
      });
    } else {
      picked.push(await shrinkPhoto(asset));
    }
  }
  return picked;
}

async function shrinkPhoto(asset: ImagePicker.ImagePickerAsset): Promise<LocalMedia> {
  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > MAX_IMAGE_EDGE) {
    context.resize(asset.width >= asset.height ? { width: MAX_IMAGE_EDGE } : { height: MAX_IMAGE_EDGE });
  }
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.75 });
  return { uri: saved.uri, kind: 'image', mimeType: 'image/jpeg', fileName: `photo-${Date.now()}-${photoCounter++}.jpg` };
}

/** Copies picked files into app storage so history keeps its photos after the cache is cleared. */
export async function persistMedia(compId: string, media: LocalMedia[]): Promise<LocalMedia[]> {
  const dir = new Directory(Paths.document, 'comps', compId);
  dir.create({ intermediates: true, idempotent: true });
  const out: LocalMedia[] = [];
  for (const [i, m] of media.entries()) {
    const ext = m.kind === 'video' ? (m.fileName.split('.').pop() || 'mp4') : 'jpg';
    const dest = new File(dir, `${i}.${ext}`);
    await new File(m.uri).copy(dest, { overwrite: true });
    out.push({ ...m, uri: dest.uri, fileName: `${i}.${ext}` });
  }
  return out;
}

export function deleteMedia(compId: string) {
  const dir = new Directory(Paths.document, 'comps', compId);
  if (dir.exists) dir.delete();
}
