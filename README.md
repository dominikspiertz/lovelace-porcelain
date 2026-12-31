# Porcelain

A calm, white (and dark) theme for Home Assistant with sixteen optional cards and a Home dashboard
that builds itself from your rooms.
Built for Home Assistant 2026.12.3.

[![CI](https://img.shields.io/github/actions/workflow/status/dominikspiertz/lovelace-porcelain/ci.yml?branch=main&label=CI)](https://github.com/dominikspiertz/lovelace-porcelain/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/dominikspiertz/lovelace-porcelain?label=release)](https://github.com/dominikspiertz/lovelace-porcelain/releases/latest)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-363636)](LICENSE)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/home-dark.png">
  <img alt="The Home dashboard: greeting, power now, what needs attention, favorites, the weather, the controls of every room and a dial for the desk lamp" src="docs/readme/home-light.png">
</picture>

## Weather

Home shows the weather of your home, today hour by hour or the next days. It says until when it rains,
and it can be a small badge beside the power, or off. The card also works in your own dashboards.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/weather-dark.png">
  <img width="100%" alt="The weather card twice: today with the next hours and their rain, and the week with rain and temperatures of each day" src="docs/readme/weather-light.png">
</picture>

## Energy

With a meter in your energy settings, Home gets an Energy tab: the power now, the energy and cost of a
day, week, month or year against the one before, the rooms and biggest users, and an estimate of what
runs all the time.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/energy-dark.png">
  <img width="100%" alt="The Energy tab: power now, the week with its cost and a chart against last week, rooms, biggest users and what always runs" src="docs/readme/energy-light.png">
</picture>

## Switch, slider or dial

A lamp can stand on Home as a large tile with a switch, with a brightness slider, or as a dial: all
lamps alike, or one device at a time. The Porcelain tile offers the same views in your own dashboards,
as far as the device supports them.

<p align="center">
  <img width="640" alt="One floor lamp as a tile with a switch, a tile with a brightness slider and a dial, in light and in dark" src="docs/readme/views.png">
</p>

## Light and dark

Home and Climate, both ways. The theme also colors Home Assistant's own cards: the room controls on
Home are its tile cards.

<img width="100%" alt="The Home and the Climate tab on a phone, in light and in dark" src="docs/readme/modes.png">

## Phone, tablet, desktop

Home is laid out for the phone first. On wider screens the same content moves into two or three
columns; the picture at the top is the desktop.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/devices-dark.png">
  <img width="100%" alt="The Home dashboard on a tablet and on a phone" src="docs/readme/devices-light.png">
</picture>

## What is different

<table width="100%">
<thead>
<tr>
<th align="left" width="20%"><img src="docs/readme/spacer.svg" width="2000" height="1" alt=""><br></th>
<th align="left" width="80%">How Porcelain does it</th>
</tr>
</thead>
<tbody>
<tr><td><b>Nothing to list</b></td><td>Home is built from your areas, devices and energy settings, and stays an ordinary dashboard you can take control of</td></tr>
<tr><td><b>Problems first</b></td><td>Alarms, weak batteries, silent devices and very humid or dry rooms stand at the top, and only while there are any</td></tr>
<tr><td><b>Fair comparisons</b></td><td>A running week is compared with the same hours of the week before. Several meters are added up</td></tr>
<tr><td><b>Charts for a finger</b></td><td>One curve per row, named beside it. Move along it with a finger, the mouse or the arrow keys while the page still scrolls</td></tr>
<tr><td><b>No accidental changes</b></td><td>On a touch screen the ring of a dial sets the lamp, and the knob in its middle only scrolls the page</td></tr>
<tr><td><b>No stale values</b></td><td>A card without a current value shows <code>–</code>, not the last one</td></tr>
<tr><td><b>Its own icons</b></td><td>Drawn in lines, and usable in any Home Assistant card as <code>porcelain:</code></td></tr>
<tr><td><b>No third party</b></td><td>The font is served by your own Home Assistant</td></tr>
</tbody>
</table>

<p align="center">
  <img width="640" alt="The dial of a desk lamp: warmth in Kelvin in light, glow in percent in dark" src="docs/readme/dials.png">
</p>

## Install

> [!NOTE]
> There is no release yet. Until the first one, [build the files yourself](#build-it-yourself). The
> way through HACS has not been tried yet.

### Cards and Home, with HACS

1. In [HACS](https://www.hacs.xyz), open the menu (⋮), choose **Custom repositories** and add
   `https://github.com/dominikspiertz/lovelace-porcelain` with the type **Dashboard**.
2. Download **Porcelain** and reload the page.

HACS takes one type per repository, so it brings the cards but not the theme.

### Theme

1. Download `porcelain.yaml` from the
   [latest release](https://github.com/dominikspiertz/lovelace-porcelain/releases/latest) to `<config>/themes/`.
2. Add this to `configuration.yaml`. If it already has a `frontend:` entry, merge the line into it:

```yaml
frontend:
  themes: !include_dir_merge_named themes
```

3. Restart Home Assistant and choose **Porcelain** in your profile.

The theme works without the cards, and the cards work with other themes. The Geist font comes with
the cards; without them the system font is used.

### Without HACS

Put all files of the release into `<config>/www/porcelain/` and add them to the same entry:

```yaml
frontend:
  extra_module_url:
    - /local/porcelain/porcelain.js?v=1
```

> [!IMPORTANT]
> Browsers keep the file for a month. After an update, raise the number in `?v=1` and restart. Use
> either this or HACS: the cards cannot be loaded twice.

### Build it yourself

With [Bun](https://bun.sh), `bun install` and `bun run build` write the same files to `dist/`.

### Check a download

In the folder with the files and `SHA256SUMS` of a release:

```bash
sha256sum --check SHA256SUMS --ignore-missing
```

```bash
gh attestation verify porcelain.js --repo dominikspiertz/lovelace-porcelain
```

## The Home dashboard

Home is an ordinary Home Assistant dashboard. Its content comes from your areas, devices and energy
settings, so a new lamp appears in its room by itself.

<table width="100%">
<thead>
<tr>
<th align="left" width="20%"><img src="docs/readme/spacer.svg" width="2000" height="1" alt=""><br>Tab</th>
<th align="left" width="80%">Shows</th>
</tr>
</thead>
<tbody>
<tr><td><b>Home</b></td><td>Power now, what needs attention, your favorites, the weather, the controls of every room, this week against last, climate by room</td></tr>
<tr><td><b>Climate</b></td><td>Temperature and humidity now and over time, with heating and air next to them</td></tr>
<tr><td><b>Energy</b></td><td>Power now, energy and cost of a day, week, month or year, rooms, biggest users and what always runs</td></tr>
</tbody>
</table>

Whatever your home does not have is left out. Without a temperature or humidity reading in any room
there is no Climate tab.

### Add it

1. Go to **Settings > Dashboards > Add dashboard**.
2. Choose **Porcelain Home** under **Community dashboards** and create it.
3. Open the menu (⋮) of the new dashboard in the list and choose **Set as default**. This applies to
   everyone who has not chosen a dashboard of their own in their profile.

Home Assistant shows its own Overview in the sidebar only while that is the default, so it disappears
from there. It is not deleted: the room names on Home open its room pages.

The options, and how to take control of single cards, are in [docs/home.md](docs/home.md).

## The cards

All sixteen are in the card picker, have a visual editor and also work in your own dashboards.

<table width="100%">
<thead>
<tr>
<th align="left" width="20%"><img src="docs/readme/spacer.svg" width="2000" height="1" alt=""><br>Card</th>
<th align="left" width="80%">Shows</th>
</tr>
</thead>
<tbody>
<tr><td><b>Attention</b></td><td>Alarms, weak batteries, silent devices and very humid or dry rooms. Hidden while there is nothing</td></tr>
<tr><td><b>Climate</b></td><td>Temperature and humidity of every room over 24 h, a week or a month</td></tr>
<tr><td><b>Consumers</b></td><td>The devices that used the most energy</td></tr>
<tr><td><b>Devices</b></td><td>All devices by room, first those that need attention</td></tr>
<tr><td><b>Dial</b></td><td>A lamp: color or warmth, and glow, as far as it supports them</td></tr>
<tr><td><b>Energy</b></td><td>Energy this week against last week</td></tr>
<tr><td><b>Energy history</b></td><td>Energy over 24 h, 30 days or 12 months, with the average</td></tr>
<tr><td><b>Energy ranking</b></td><td>The rooms or devices that used the most in the chosen period</td></tr>
<tr><td><b>Energy used</b></td><td>Energy and cost of a day, week, month or year, against the one before</td></tr>
<tr><td><b>Greeting</b></td><td>Day and greeting</td></tr>
<tr><td><b>Heading</b></td><td>A section heading</td></tr>
<tr><td><b>Power</b></td><td>Power now and its recent history</td></tr>
<tr><td><b>Rooms</b></td><td>Temperature and humidity of every room now</td></tr>
<tr><td><b>Always running</b></td><td>An estimate of what runs all the time and what it costs</td></tr>
<tr><td><b>Tile</b></td><td>A state or reading, or a device as a switch, slider or dial. Tap for details</td></tr>
<tr><td><b>Weather</b></td><td>The weather now, the next hours and rain, or the week. Tap for details</td></tr>
</tbody>
</table>

Their options are in [docs/cards.md](docs/cards.md).

## Try it without touching your home

Needs Docker and Bun.

```bash
bun install
```

```bash
bun run e2e:up
```

Then open <http://127.0.0.1:8124>. All devices there are made up, and so are the weeks of readings
behind the charts. Everything it writes stays in a Docker volume; `bun run e2e:reset` removes it
again.

> [!WARNING]
> The test home lets every local request in without a password. Keep it on your own machine.

## Languages

The cards speak Chinese (Simplified), Dutch, English, French, German, Italian, Polish and Spanish;
other languages fall back to English. [docs/languages.md](docs/languages.md) says how to add or fix one.

## Status

- Tested in the test home with Home Assistant 2026.12.3, not with older versions.
- Tested in the engines of Chrome, Firefox and Safari, the last one also at the size of an iPhone.
- An automated accessibility check ([axe](https://github.com/dequelabs/axe-core), WCAG 2.2 AA) of
  Home and of the color dial finds no faults in light and dark. It is no full audit, and it leaves out
  the zoom that Home Assistant itself turns off.

## Contributing

Bug reports and ideas are welcome as [issues](https://github.com/dominikspiertz/lovelace-porcelain/issues).
Pull requests are not taken yet. The rules for working on the code are in [`AGENTS.md`](AGENTS.md).

## Font

[Geist](https://github.com/vercel/geist-font), SIL Open Font License, in `assets/`.
