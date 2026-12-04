# KuroLauncher branding

`KuroLauncher.svg` is the editable source. The red iOS-style tile has a visible,
soft coral-to-crimson gradient, a fine light outline, and the graphite cube / K
mark. The exterior corners are transparent.

Run `npm run build:branding` to reproduce all assets. `npm run build` also runs it.

- `KuroLauncher.png` and `KuroLauncher-master.png`: identical 2048 × 2048 PNGs.
- `icons/`: PNG exports from 16 to 2048 px, rendered directly from the SVG.
- `KuroLauncher.ico`: 16, 24, 32, 48, 64, 128 and 256 px PNG frames for Windows.
- `build/`: matching installer/uninstaller icons and legacy NSIS artwork.

The README, launcher and installer use the same master. Windows selects an ICO
frame appropriate to the display size and DPI; there is no separate desktop logo.
The packaged application also includes the ICO as its window/taskbar icon.

Image generation was used for early visual studies. The shipping artwork is
constructed in SVG for precise gradients, clean alpha edges and reproducible
exports. Final design brief: red with a visible but soft transition, a light fine
outline, an iOS rounded square, and the existing graphite cube with a white K.
