const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');

module.exports = (env, argv) => {
  const isDev = argv.mode === 'development';

  return {
    mode: isDev ? 'development' : 'production',
    entry: {
      renderer: path.join(__dirname, 'src/renderer/index.js')
    },
    output: {
      path: path.join(__dirname, 'public'),
      filename: 'bundle.js',
      clean: false
    },
    target: 'web',
    devtool: isDev ? 'eval-source-map' : false,
    module: {
      rules: [
        {
          test: /\.js$/,
          exclude: /node_modules/,
          use: {
            loader: 'babel-loader',
            options: {
              presets: ['@babel/preset-env', '@babel/preset-react']
            }
          }
        },
        {
          test: /\.css$/,
          use: ['style-loader', 'css-loader']
        },
        {
          test: /\.(png|jpg|gif|ico|svg)$/,
          type: 'asset/resource'
        }
      ]
    },
    plugins: [
      new HtmlWebpackPlugin({
        template: path.join(__dirname, 'public/index.html'),
        filename: 'index.html',
        minify: false,
        inject: true
      })
    ],
    resolve: {
      extensions: ['.js', '.jsx'],
      alias: {
        '@': path.join(__dirname, 'src/renderer')
      }
    }
  };
};
