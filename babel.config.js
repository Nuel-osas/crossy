module.exports = (api) => {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
    // @mysten/sui ships static class blocks, which Expo 52's preset does not compile.
    plugins: ["@babel/plugin-transform-class-static-block"],
  };
};
