/* global __dirname */
const { getDefaultConfig } = require('expo/metro-config');

const expoTransformer = require(
  getDefaultConfig(__dirname).transformer.babelTransformerPath
);

module.exports = {
  ...expoTransformer,
  transform(args) {
    if (!args.filename.endsWith('.geojson')) {
      return expoTransformer.transform(args);
    }

    return expoTransformer.transform({
      ...args,
      src: `export default ${args.src};`,
    });
  },
  getCacheKey(options) {
    return `geojson-module-v1:${expoTransformer.getCacheKey(options)}`;
  },
};
