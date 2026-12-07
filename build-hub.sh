#!/bin/sh
# Builds the PlayVolt hub for Cloudflare Pages (project root: repository root,
# build command: sh build-hub.sh, output directory: hub-dist).
# Copies the hub and its remaining static games. Dedicated Cloudflare Pages games
# are linked externally. Never publish the old Bluff HTML or the React source tree here.
set -e
rm -rf hub-dist
mkdir -p hub-dist
cp index.html auth.js _redirects reset-password.html hub-dist/   # reset-password: shared PlayVolt password reset (all games)
for dir in whos-the-worst whos-the-worst-adult rushing-blur soul-harvest riot-roll sounds; do
  [ -d "$dir" ] && cp -R "$dir" hub-dist/
done
rm -rf hub-dist/riot-roll/supabase
mkdir -p hub-dist/dominoes/public hub-dist/pin-and-spin/public hub-dist/drop-and-block/public
cp dominoes/public/dekabess-logo-lobby.webp hub-dist/dominoes/public/
cp pin-and-spin/public/pin-and-spin-logo.webp hub-dist/pin-and-spin/public/
cp drop-and-block/public/drop-block-logo.webp hub-dist/drop-and-block/public/
mkdir -p hub-dist/assets
cp bluff/public/bluff-logo.webp hub-dist/assets/
echo "Hub built in hub-dist/"
