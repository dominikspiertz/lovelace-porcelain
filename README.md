# Porcelain

**A UI kit for Home Assistant: a Home dashboard that builds itself, the cards it is made of, and a
theme to match.**

One consistent interface for your lights, rooms, climate, energy and weather, on a phone, a tablet and
a desktop, in light and dark. You do not list a single entity: Home is built from the areas, devices
and energy settings you already have.

<!-- ha-marketplace:exclude-start -->

[![Release](https://img.shields.io/github/v/release/dominikspiertz/lovelace-porcelain?label=release)](https://github.com/dominikspiertz/lovelace-porcelain/releases/latest)
![Home Assistant 2026.12 or newer](https://img.shields.io/badge/Home%20Assistant-2026.12%2B-2f6aff)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-363636)](LICENSE)

[Install](#installation) · [Home](#the-home-dashboard) · [Climate](#climate) · [Energy](#energy) ·
[Cards](#the-cards) · [Theme](#theme)

<!-- ha-marketplace:exclude-end -->

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/home-dark.png">
  <img alt="The Home dashboard: greeting, power now, what needs attention, favorites, the weather, the controls of every room and a dial for the desk lamp" src="docs/readme/home-light.png">
</picture>

## What you get

<table width="100%">
<thead>
<tr>
<th align="left" width="20%"><img src="docs/readme/spacer.svg" width="2000" height="1" alt=""><br>Part</th>
<th align="left" width="80%">What it is</th>
</tr>
</thead>
<tbody>
<tr><td><b>Home dashboard</b></td><td>Three views, Home, Climate and Energy, built from your own home</td></tr>
<tr><td><b>Sixteen cards</b></td><td>For your own dashboards too, from a single tile to the energy of a year</td></tr>
<tr><td><b>Theme</b></td><td>Light and dark, for the whole of Home Assistant</td></tr>
<tr><td><b>Icons and font</b></td><td>Line icons usable in any card as <code>porcelain:</code>, and the Geist font</td></tr>
<tr><td><b>Weather</b></td><td>Today hour by hour or the next days, as a card or a small badge</td></tr>
<tr><td><b>Loading states</b></td><td>A card holds its place while it loads, so the page does not jump</td></tr>
<tr><td><b>Eight languages</b></td><td>Written in the language of your Home Assistant profile</td></tr>
</tbody>
</table>

## The Home dashboard

Home is an ordinary Home Assistant dashboard that builds itself. Add a lamp to a room and it appears
there.

<table width="100%">
<thead>
<tr>
<th align="left" width="20%"><img src="docs/readme/spacer.svg" width="2000" height="1" alt=""><br>View</th>
<th align="left" width="80%">Shows</th>
</tr>
</thead>
<tbody>
<tr><td><b>Home</b></td><td>Power now, what needs attention, your favorites, the weather, the controls of every room, this week against last, climate by room</td></tr>
<tr><td><b>Climate</b></td><td>Temperature and humidity now and over time, with heating and air next to them</td></tr>
<tr><td><b>Energy</b></td><td>Power now, energy and cost of a day, week, month or year, rooms, top devices and what always runs</td></tr>
</tbody>
</table>

Whatever your home does not have is left out.

- **Problems first.** Alarms, weak batteries, silent devices and very humid or dry rooms stand at the
  top, and only while there are any.
- **Your favorites.** Those of Home Assistant's Overview, otherwise what you use most. You can also
  pick them yourself.
- **Every room.** Its controls, lamps first. The room name opens Home Assistant's page of the room.
- **Yours to adjust.** Hide rooms or devices, set humidity and battery limits, choose the weather and
  how lamps look, all in the options of the dashboard. Or choose **Take control** and edit it like any
  other dashboard. From then on it no longer follows your home by itself.

All options are in [docs/home.md](docs/home.md).

### Phone, tablet, desktop

Home is laid out for the phone first. On wider screens the same content moves into two or three
columns.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/devices-dark.png">
  <img width="100%" alt="The Home dashboard on a tablet and on a phone" src="docs/readme/devices-light.png">
</picture>

## Climate

The temperature and humidity of every room, now and over 24 hours, a week or a month. All rooms are
drawn to the same scale, so a restless curve is a restless room. Humidity is colored only when it is
off, and a room that is humid by nature can have its own limit.

<img width="100%" alt="The Home and the Climate tab on a phone, in light and in dark" src="docs/readme/modes.png">

## Energy

With a meter in your energy settings, Home gets an Energy view.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/energy-dark.png">
  <img width="100%" alt="The Energy view: power now, the week with its cost and a chart against last week, rooms, top devices and what always runs" src="docs/readme/energy-light.png">
</picture>

- **Fair comparisons.** A running week is compared with the same hours of the week before. Several
  meters are added up.
- **Who used it.** The rooms and devices that used the most, with what they cost.
- **What never stops.** An estimate of what runs all the time, and what that is in a year.
- **Honest figures.** Each says until when it reaches. A missing reading stays a gap.
- **Read only.** Porcelain reads your energy settings and never changes them.

The figures are electricity, counted at your grid meter. There are no views for solar production,
batteries, gas or water; Home Assistant's own Energy dashboard has those.

## Weather

Home shows the weather of your home, today hour by hour or the next days. It can say until when it
rains, and it can be a small badge beside the power, or off.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/weather-dark.png">
  <img width="100%" alt="The weather card twice: today with the next hours and their rain, and the week with rain and temperatures of each day" src="docs/readme/weather-light.png">
</picture>

## Lamps and switches

A lamp can stand on Home as a large tile with a switch, with a brightness slider, or as a dial: all
lamps alike, or one device at a time. The Porcelain tile offers the same views in your own dashboards,
as far as the device supports them.

<p align="center">
  <img width="640" alt="One floor lamp as a tile with a switch, a tile with a brightness slider and a dial, in light and in dark" src="docs/readme/views.png">
</p>

The dial sets color or warmth and glow. On a touch screen its ring sets the lamp and the knob in the
middle only scrolls the page, so nothing changes by accident.

<p align="center">
  <img width="640" alt="The dial of a desk lamp: warmth in Kelvin in light, glow in percent in dark" src="docs/readme/dials.png">
</p>

## The cards

All sixteen are in the card picker and work in your own dashboards. Those with options have a visual
editor.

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

## Theme

A calm, white theme with a dark side. It also colors Home Assistant's own cards, such as the tiles in
your rooms. The cards work with other themes too, and the theme works without the cards.

## Languages and formats

Porcelain writes its own texts in Chinese (Simplified), Dutch, English, French, German, Italian,
Polish and Spanish. Other languages read English. It follows your Home Assistant profile for the
language, the number format, the time format, the time zone and the first day of the week.

## Built to be trusted

- **Local.** The cards and the font come from your own Home Assistant. No third party is asked for
  anything.
- **No stale values.** A card without a current value shows `–`, not the last one.
- **Nothing switches by itself.** A card operates a device only when you do.
- **Usable.** Charts can be read with a finger, the mouse or the arrow keys while the page still
  scrolls. Home, the Energy view, the device views and the weather are checked automatically for
  accessibility (WCAG 2.2 AA) in light and dark. That is no full audit.

## Requirements

- Home Assistant **2026.12** or newer. Use 2026.12.2 or later, which fixes security issues of Home
  Assistant itself.
- A current browser. Porcelain is tested in the engines of Chrome, Firefox
  and Safari, the last one also at the size of an iPhone.

Home shows what your home can tell it:

<table width="100%">
<thead>
<tr>
<th align="left" width="20%"><img src="docs/readme/spacer.svg" width="2000" height="1" alt=""><br>For</th>
<th align="left" width="80%">You need</th>
</tr>
</thead>
<tbody>
<tr><td><b>Rooms</b></td><td>Devices assigned to areas</td></tr>
<tr><td><b>Climate</b></td><td>A temperature or humidity sensor in an area</td></tr>
<tr><td><b>Energy</b></td><td>A grid meter or individual devices in the energy settings; a price for costs</td></tr>
<tr><td><b>Histories</b></td><td>Sensors with long-term statistics (a <code>state_class</code>)</td></tr>
<tr><td><b>Weather</b></td><td>A <code>weather</code> entity</td></tr>
</tbody>
</table>

## Installation

Porcelain comes in two parts: the **cards with the Home dashboard**, installed through the
Marketplace, and the **theme**, which you copy once. The Marketplace takes one kind of content per
repository, so it does not bring the theme.

<!-- ha-marketplace:exclude-start -->

### 1. Cards and Home

You need an administrator account and a GitHub account, which Home Assistant asks you to connect the
first time.

[![Open the Porcelain repository in your Home Assistant Marketplace](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=dominikspiertz&repository=lovelace-porcelain&category=plugin)

Or by hand:

1. Go to **Settings > Marketplace**. Accept the notice if you open it for the first time.
2. Select **Add from link** in the upper right corner.
3. Enter `https://github.com/dominikspiertz/lovelace-porcelain` under **GitHub link** and select
   **Add**. If asked for a **Type**, choose **Dashboard** and select **Add** again.
4. Open **Porcelain** in the list, select **Install** and confirm with **Install**.
5. Reload your browser. If Home Assistant asks for a restart in a repair, restart it.

See [Home Assistant's Marketplace documentation](https://www.home-assistant.io/integrations/marketplace/)
for more.

<!-- ha-marketplace:exclude-end -->

### 2. Theme

1. Download `porcelain.yaml` from the
   [latest release](https://github.com/dominikspiertz/lovelace-porcelain/releases/latest) into
   `<config>/themes/`.
2. Make sure `configuration.yaml` loads that folder. Many installations already do. If it already has a
   `frontend:` entry, merge the line into it:

```yaml
frontend:
  themes: !include_dir_merge_named themes
```

3. Restart Home Assistant and choose **Porcelain** under **Theme** in your profile.

### 3. Add the Home dashboard

1. Go to **Settings > Dashboards > Add dashboard**.
2. Choose **Porcelain Home** under **Community dashboards** and create it.
3. Optional: open the menu (⋮) of the new dashboard in the list and choose **Set as default**. This
   applies to everyone who has not chosen a dashboard of their own in their profile.

Home Assistant shows its own Overview in the sidebar only while that is the default, so it disappears
from there. It is not deleted: the room names on Home open its room pages.

### Updates

- **Cards and Home:** a new version appears under **Settings > Updates** with its release notes. Home
  Assistant looks for new versions of repositories added from a link every 48 hours. Reload your
  browser after installing it.
- **Theme:** download the new `porcelain.yaml` over the old one and restart Home Assistant.

<!-- ha-marketplace:exclude-start -->

### Without the Marketplace

1. Put all files of the [latest release](https://github.com/dominikspiertz/lovelace-porcelain/releases/latest)
   into `<config>/www/porcelain/`. The `porcelain.yaml` among them also goes into `<config>/themes/`,
   as above.
2. Add this to `configuration.yaml`, in the same `frontend:` entry, and restart Home Assistant:

```yaml
frontend:
  extra_module_url:
    - /local/porcelain/porcelain.js?v=1
```

Browsers keep the file for a month. After an update, raise the number in `?v=1` and restart. Use either
this or the Marketplace, not both: the cards cannot be loaded twice.

<!-- ha-marketplace:exclude-end -->

## Help and feedback

Bug reports and ideas are welcome as [issues](https://github.com/dominikspiertz/lovelace-porcelain/issues).
Please report a vulnerability privately, as [SECURITY.md](SECURITY.md) says. Pull requests are not
taken yet. To build or work on Porcelain, see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Porcelain is under the [Apache License 2.0](LICENSE). The [Geist](https://github.com/vercel/geist-font)
font is under the SIL Open Font License.
