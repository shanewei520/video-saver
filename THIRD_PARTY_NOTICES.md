# Third-party notices

`src/isaac64.mjs` is a JavaScript compatibility port of the ISAAC64 initialization, generation and byte-order logic documented in:

- https://github.com/ltaoo/wx_channels_download/blob/main/pkg/scraper/wxchannels/decrypt.go
- That source attributes its original Go code to Hanson / WechatSphDecrypt.
- ISAAC64 was designed by Bob Jenkins.

The referenced ltaoo repository distributes this code under MIT with Commons Clause v1.0. Its complete license is reproduced in `LICENSE.isaac64`. Those terms apply to this derived file; in particular, the license does not authorize selling the covered software. This is a personal local utility, not a commercial distribution.

For independent conformance verification only, test vectors were generated using Tencent's publicly served `decrypt-video-core/1.3.0/wasm_video_decode.wasm` and `wasm_video_decode.js`, from `https://res.wx.qq.com/t/wx_fed/cdn_libs/res/decrypt-video-core/1.3.0/`. The tests store only numeric-seed SHA-256 reference results. Those Tencent binaries are not distributed with the source and are not loaded by the app at runtime.

No third-party JavaScript or Python runtime packages are required. The app uses Node.js standard libraries and the OpenSSL and security/networksetup utilities provided with macOS.

The marketing page includes two illustrative photographs from Unsplash, optimized to WebP and embedded locally in `public/style.css` under the Unsplash License (https://unsplash.com/license). Source image identifiers: `photo-1518837695005-2083093ee35b` (ocean) and `photo-1464822759023-fed622ff2c3b` (mountain). They illustrate the interactive product demo and are not videos downloaded from the supported platforms. No external image requests are made when the page loads.


## 平台识别图标

微信视频号与小红书图标取自各自官网引用的资源，商标及图标权利归对应权利人。仅用于说明本工具支持的平台。原始地址记录在 public/brand/platforms/sources.json。

## Desktop distribution (v1.1)

The desktop application bundles Electron (MIT; see the runtime's LICENSE and LICENSES.chromium.html), Node.js and Chromium with their upstream notices. Locally generated X.509 certificates use node-forge (BSD-3-Clause / GPL-2.0 dual license; distributed under BSD-3-Clause, see node_modules/node-forge/LICENSE). Electron Builder and NSIS are build-time tools. Runtime dependencies and their licenses are retained in the packaged app and Electron resources. No personal certificates or private keys are distributed.
