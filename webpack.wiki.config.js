const path = require('path')
const { createConfig } = require('./webpack.config.base')

const webpackConfig = createConfig({ isApp: false })

webpackConfig.entry.index = './src/wiki.tsx'
// Legacy builders keep this last stylesheet; new builders reuse their inline copy.
webpackConfig.entry['wiki-theme'] = './src/style/wiki-design.css'
webpackConfig.output.publicPath = `/__$basename$__/release/`
webpackConfig.output.path = path.join(__dirname, 'release')

module.exports = webpackConfig
