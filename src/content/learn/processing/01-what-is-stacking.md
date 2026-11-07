---
title: "What Is Stacking, and Why Does It Work?"
description: "The single most important idea in astrophotography processing, explained without the maths."
path: processing
order: 1
minutes: 7
---

## The problem: noise

Every astrophoto contains **signal** (light from your target) and **noise** (random speckle from the sensor and the sky itself). Faint objects can be buried in it.

## The solution: averaging

Signal is the same in every frame, but noise is random. Average many frames together and the random noise cancels out while the signal stays put.

The improvement follows a square-root rule:

| Frames stacked | Noise improvement |
| --- | --- |
| 4 | 2× cleaner |
| 16 | 4× cleaner |
| 64 | 8× cleaner |

That's why astrophotographers talk about **total integration time** rather than single exposures.

## Calibration frames

Stacking software can also subtract problems that *aren't* random:

- **Darks**: shot with the lens cap on, they map hot pixels and thermal noise.
- **Flats**: shot of an evenly lit surface, they correct vignetting and dust shadows.
- **Bias**: the shortest possible exposures, they capture the sensor's read-out pattern.

## Free stacking software

- [Siril](https://siril.org/) (Windows, macOS, Linux): powerful and free
- [Sequator](https://sites.google.com/view/sequator/) (Windows): great for Milky Way and nightscapes
- [DeepSkyStacker](http://deepskystacker.free.fr/) (Windows): a long-time favourite

> **Exercise:** Stack the 20 frames from the Milky Way lesson in Sequator or Siril, and compare the result to a single frame.
