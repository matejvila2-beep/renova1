import {cp,mkdir} from "node:fs/promises";
import {join} from "node:path";
const out=join(process.cwd(),"public","renova-ocr","v7-hrv1");
await mkdir(out,{recursive:true});
for(const [file,target] of [
 ["node_modules/tesseract.js/dist/worker.min.js","worker.min.js"],
 ["node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js","tesseract-core-lstm.wasm.js"],
 ["node_modules/tesseract.js-core/tesseract-core-lstm.wasm","tesseract-core-lstm.wasm"],
 ["node_modules/@tesseract.js-data/hrv/4.0.0_best_int/hrv.traineddata.gz","hrv.traineddata.gz"],
 ["node_modules/tesseract.js-core/LICENSE","LICENSE-tesseract-core.txt"],
 ["node_modules/tesseract.js/LICENSE.md","LICENSE-tesseract.txt"],
]) await cp(file,join(out,target));
