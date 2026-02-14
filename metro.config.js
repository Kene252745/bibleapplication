const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const assetExts = new Set(config.resolver.assetExts);
assetExts.add('db');
assetExts.add('sqlite');
config.resolver.assetExts = [...assetExts];

module.exports = config;
