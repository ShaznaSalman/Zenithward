---
title: "Sky Coordinates 101"
description: "Right Ascension, Declination, altitude and azimuth: how astronomers give directions in the sky."
path: beginner
order: 3
minutes: 9
---

Every object in the sky has an "address". Learn to read it and you can find anything, with a GoTo mount, a planetarium app, or a printed star chart.

## Two kinds of coordinates

| System | Tied to | Changes with time/place? | Used for |
| --- | --- | --- | --- |
| **RA / Dec** (equatorial) | The stars | No, fixed* | Catalogues, GoTo mounts, star charts |
| **Alt / Az** (horizontal) | *Your* horizon | Yes, constantly | "Where do I look right now?" |

\*Strictly speaking they drift very slowly over centuries (precession), which is why catalogues quote an *epoch* such as **J2000**.

## Declination (Dec): sky latitude

Imagine Earth's latitude lines projected onto the sky.

- The **celestial equator** is Dec **0°**.
- The **north celestial pole** (right next to Polaris) is **+90°**, and the south pole is **−90°**.
- Written as degrees, arcminutes and arcseconds: the Orion Nebula is at **−05° 23′ 28″**, just south of the celestial equator.

## Right Ascension (RA): sky longitude

RA is measured **eastward** along the celestial equator, in **hours** (0h to 24h) rather than degrees, because the sky turns once roughly every 24 hours.

- 1 hour of RA = 15° of sky (at the equator).
- The zero point is where the Sun crosses the equator at the March equinox.
- The Andromeda Galaxy is at **RA 00h 42m 44s**.

## Altitude & azimuth: "look there"

- **Altitude**: degrees above the horizon (0° = horizon, 90° = straight overhead, the *zenith*).
- **Azimuth**: compass direction, measured from **north (0°)** through **east (90°)**, south (180°) and west (270°).

Your fist at arm's length is about **10°** of altitude, which is handy for judging height.

## Connecting the two: sidereal time

The sky turns about 4 minutes faster than our clocks each day, because Earth orbits the Sun as it spins. Astronomers track this with **sidereal time**: an object is highest in the sky (it *transits* due south or north) when the **local sidereal time equals its RA**.

That's why objects rise about 4 minutes earlier each night, or roughly **2 hours earlier each month**, and why the winter and summer skies look different.

## What can you see from your latitude?

From latitude **φ**, an object at declination **δ**:

- reaches a **maximum altitude** of 90° − |φ − δ|
- **never rises** if δ < φ − 90° (Northern Hemisphere)
- **never sets** (it's *circumpolar*) if δ > 90° − φ

From London (51.5° N), anything north of Dec +38.5° never sets, and anything south of −38.5° never rises. That's why the Magellanic Clouds are a Southern Hemisphere treat.

> **Exercise:** Open the [Sky Atlas](/atlas/), set your location, and find one object that's circumpolar for you and one that never rises. Then press **▶ Play the night** and watch them move.
