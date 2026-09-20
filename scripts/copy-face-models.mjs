import { copyFile, mkdir } from 'node:fs/promises'

/*
 * The face models ship inside @vladmandic/face-api. Copying them into public/
 * at build time keeps 6.7 MB of weights out of git and guarantees they match
 * the installed version of the engine that reads them.
 */
const MODELS = [
  'tiny_face_detector_model-weights_manifest.json',
  'tiny_face_detector_model.bin',
  'face_landmark_68_tiny_model-weights_manifest.json',
  'face_landmark_68_tiny_model.bin',
  'face_recognition_model-weights_manifest.json',
  'face_recognition_model.bin',
]

const from = 'node_modules/@vladmandic/face-api/model'
const into = 'public/models'

await mkdir(into, { recursive: true })
await Promise.all(MODELS.map((name) => copyFile(`${from}/${name}`, `${into}/${name}`)))
console.log(`Copiados ${MODELS.length} archivos de modelos a ${into}`)
