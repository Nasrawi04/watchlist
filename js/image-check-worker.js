/* The picture check's model (MSSImageCheck, config.js), off the page's own thread so picking a picture never freezes it
   (owner, 5 Dec 2026: "very laggy"). In: { id, blob } = look at this picture (it gets ready by itself). Out: { ready } · { id, scores } · { id, err } */
self.window = self;      // the model files put themselves on window
const V = 'vendor/';
const model = (async () => {
  importScripts(V + 'tfjs-4.22.0.min.js', V + 'nsfwjs-4.4.0.min.js', V + 'nsfwjs-model/model-4.4.0.min.js', V + 'nsfwjs-model/group1-shard1of1-4.4.0.min.js');
  const m = await nsfwjs.load();
  await m.classify(new ImageData(224, 224));      // the first look is the slow one: done before there's a picture
  return m;
})();
model.then(() => postMessage({ ready: true }), err => postMessage({ ready: false, err: String(err) }));
onmessage = async ({ data }) => {
  try {
    const m = await model, bmp = await createImageBitmap(data.blob), c = new OffscreenCanvas(bmp.width, bmp.height), g = c.getContext('2d');
    g.drawImage(bmp, 0, 0); bmp.close();
    postMessage({ id: data.id, scores: await m.classify(g.getImageData(0, 0, c.width, c.height)) });
  }
  catch (err) { postMessage({ id: data.id, err: String(err) }); }
};
