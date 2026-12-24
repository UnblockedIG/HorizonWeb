# System requirements

HorizonWeb runs in a desktop browser. There is nothing to install. Pick the row that matches what you want, then choose that preset in **Settings → Graphics**.

## Which computer for which quality

| | Preset | Goal | Graphics | Processor | Memory |
|---|---|---|---|---|---|
| **Minimum** | Low | 1080p, about 55 FPS | Radeon 610M or similar built-in graphics | 4 cores, 2020 or newer | 8 GB |
| **Good** | Medium | 1080p, 60 FPS | Intel Iris Xe, Radeon 660M | 4 cores, 2020 or newer | 8 GB |
| **Recommended** | High | 1080p, 60 FPS | GeForce GTX 1650, Radeon 780M, Apple M1 | 6 cores | 16 GB |
| **Full look** | Ultra | 1080p, 60 FPS | GeForce GTX 1660 or RTX 3050, Radeon RX 6600, Apple M2 Pro | 6 cores | 16 GB |
| **High resolution** | Ultra | 1440p, 60 FPS | GeForce RTX 3060, Radeon RX 6700 XT | 6 cores or more | 16 GB |
| **4K** | Ultra | 2160p, 60 FPS | GeForce RTX 4070, Radeon RX 7800 XT | 8 cores | 16 GB |

**Only the minimum row was tested.** The others are estimates worked out from the measurements below, so your speed can differ.

## Measured speed

On a small laptop chip: AMD Ryzen 5 7520U with built-in Radeon 610M and 14 GB of memory. Firefox on Linux, 1920 × 1080, dynamic resolution off, screen limit 60 FPS, version 0.11.1.

| Preset | Drawn at | Caledon | Tokyo |
|---|---|---:|---:|
| Low | 1344 × 756 | 55 to 59 FPS | 55 to 57 FPS |
| Medium | 1728 × 972 | 43 to 45 FPS | 48 to 50 FPS |
| High | 1920 × 1080 | 30 to 33 FPS | 33 to 35 FPS |
| Ultra | 2400 × 1350 | 21 to 22 FPS | 24 to 27 FPS |

These are averages over short automatic drives with traffic. Single moments can be slower. The test browser ran without a window, so a normal window can differ a little.

## What each preset shows

| Preset | Resolution | View distance | Shadows | Reflections | Smooth edges | Bloom and contact shading |
|---|---:|---:|---|---|---|---|
| Low | 70 % | 480 m | Off | Simple | Off | Off |
| Medium | 90 % | 700 m | Basic | Low | Filter | Off |
| High | 100 % | 1,100 m | Sharp | High | 4× | On |
| Ultra | 125 % | 1,500 m | Sharpest | Best | 4× | On |

## Browser

- A current desktop version of **Firefox**, **Chrome**, **Edge** or **Safari** with WebGL 2 and hardware acceleration switched on. Firefox on Linux is the only one tested so far.
- Phones and tablets are not supported.
- Up to about 100 MB is downloaded if you visit everything. Tokyo loads piece by piece as you drive.
- Keyboard or gamepad.

## If it runs slowly

1. Lower **Resolution** in Settings → Graphics first. It matters more than any other option.
2. Choose the next lower preset, or let **Auto tune** pick one.
3. Turn on **Dynamic resolution**. It lowers the resolution only while the frame rate drops.
4. Check that hardware acceleration is on in your browser. Without it the game is not playable.
5. On a laptop, plug in the charger and close other tabs.

Press **F** while driving to see your frame rate.
