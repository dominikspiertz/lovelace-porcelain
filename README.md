<h1 align="center">Porcelain</h1>

<p align="center">
  <b>A Home Assistant dashboard that builds itself, sixteen cards and a theme.</b><br>
  Light and dark, on a computer, a tablet and a phone. You do not list a single entity.
</p>

<!-- ha-marketplace:exclude-start -->

<p align="center">
  <a href="https://github.com/dominikspiertz/lovelace-porcelain/releases/latest"><img alt="Release" src="https://img.shields.io/github/v/release/dominikspiertz/lovelace-porcelain?label=release&color=2f6aff"></a>
  <img alt="Home Assistant 2026.12 or newer" src="https://img.shields.io/badge/Home%20Assistant-2026.12%2B-2f6aff">
  <a href="LICENSE"><img alt="License: Apache-2.0" src="https://img.shields.io/badge/license-Apache--2.0-363636"></a>
</p>

<p align="center">
  <a href="#installation"><b>Install</b></a> ·
  <a href="docs/home.md">Home</a> ·
  <a href="docs/cards.md">Cards</a> ·
  <a href="docs/languages.md">Languages</a>
</p>

<!-- ha-marketplace:exclude-end -->

<picture>
  <source media="(max-width: 600px)" srcset="docs/readme/hero-narrow.png">
  <img width="100%" alt="The Porcelain Home dashboard in Home Assistant with its sidebar, half light and half dark, with the Climate view on a tablet and the list of what needs attention on a phone" src="docs/readme/hero.png">
</picture>

## Problems first

What needs you stands at the top: leaks, weak batteries, silent devices, rooms too dry or too humid.
Energy is compared with the same hours of the week before, green for less, amber and red for more.

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/readme/states-narrow-dark.png">
  <source media="(max-width: 600px)" srcset="docs/readme/states-narrow-light.png">
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/states-dark.png">
  <img width="100%" alt="Four cards: what needs attention, the top devices with their change, temperature and humidity of every room, and the energy of this week" src="docs/readme/states-light.png">
</picture>

## Energy

Power now, the day, week, month or year with its cost, rooms, top devices and what never stops.

<picture>
  <source media="(max-width: 600px)" srcset="docs/readme/energy-narrow.png">
  <img width="100%" alt="The Energy view, half light and half dark" src="docs/readme/energy.png">
</picture>

## Climate

Every room now and over 24 hours, a week or a month. Only what is off gets a color.

<picture>
  <source media="(max-width: 600px)" srcset="docs/readme/climate-narrow.png">
  <img width="100%" alt="The Climate view, half light and half dark" src="docs/readme/climate.png">
</picture>

## Tablet

Home is laid out for the phone first and moves into two or three columns on wider screens.

<img width="100%" alt="Home on a tablet in light and Energy on a tablet in dark" src="docs/readme/tablet.png">

## Lamps

A switch, a brightness slider or a dial: for all lamps alike, or one device at a time.

<p align="center">
  <img width="640" alt="One floor lamp as a tile with a switch, a tile with a brightness slider and a dial, in light and in dark" src="docs/readme/views.png">
</p>

On a touch screen the ring of a dial sets the lamp and the knob only scrolls, so nothing changes by
accident.

<p align="center">
  <img width="640" alt="The dial of a desk lamp: warmth in Kelvin in light, glow in percent in dark" src="docs/readme/dials.png">
</p>

## Weather

Today hour by hour or the next days, as a card or a small badge.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/weather-dark.png">
  <img width="100%" alt="The weather card twice: today with the next hours and their rain, and the week with rain and temperatures of each day" src="docs/readme/weather-light.png">
</picture>

## Built to be trusted

- **Local.** Cards and font come from your own Home Assistant. No third party is asked for anything.
- **Honest.** A card without a current value shows `–`, and a gap in a history stays a gap.
- **Yours.** Nothing switches by itself. **Take control** turns Home into an ordinary dashboard.

## Requirements

- Home Assistant **2026.12** or newer. Use 2026.12.2 or later, which fixes security issues of Home
  Assistant itself.
- A current browser, tested in the engines of Chrome, Firefox and Safari.

What Home shows depends on [what your home can tell it](docs/home.md#what-your-home-needs).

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

<details>
<summary>Copy the files by hand</summary>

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

</details>

<!-- ha-marketplace:exclude-end -->

## Help and feedback

Bug reports and ideas are welcome as [issues](https://github.com/dominikspiertz/lovelace-porcelain/issues).
Please report a vulnerability privately, as [SECURITY.md](SECURITY.md) says. Pull requests are not
taken yet. To build or work on Porcelain, see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Porcelain is under the [Apache License 2.0](LICENSE). The [Geist](https://github.com/vercel/geist-font)
font is under the SIL Open Font License.
