#!/bin/bash
# Проставляє версію кешу за вмістом файлів — запускати перед кожним комітом.
set -e
cd "$(dirname "$0")"
V=$(cat index.html app.css manifest.webmanifest js/*.js vendor/*.js icons/*.* | sha256sum | cut -c1-10)
sed -i "s/^const VERSION = .*/const VERSION = '$V';/" sw.js
echo "version $V"
