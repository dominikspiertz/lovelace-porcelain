# The Home dashboard

How to add it is in the [README](../README.md#3-add-the-home-dashboard).

## What it shows

| View    | Shows                                                                                                                             |
| ------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Home    | Power now, what needs attention, your favorites, the weather, the controls of every room, this week against last, climate by room |
| Climate | Temperature and humidity now and over time, with heating and air next to them                                                     |
| Energy  | Power now, energy and cost of a day, week, month or year, rooms, top devices and what always runs                                 |

- **Problems first.** Alarms, weak batteries, silent devices and very humid or dry rooms stand at the
  top, and only while there are any.
- **Your favorites.** Those of Home Assistant's Overview, otherwise what you use most. You can also
  pick them yourself.
- **Every room.** Its controls, lamps first. The room name opens Home Assistant's page of the room.
- **It follows your home.** Add a lamp to a room and it appears there.

## What your home needs

Whatever your home does not have is left out.

| For       | You need                                                                     |
| --------- | ---------------------------------------------------------------------------- |
| Rooms     | Devices assigned to areas                                                    |
| Climate   | A temperature or humidity sensor in an area                                  |
| Energy    | A grid meter or individual devices in the energy settings; a price for costs |
| Histories | Sensors with long-term statistics (a `state_class`)                          |
| Weather   | A `weather` entity                                                           |

## Change it

The pencil opens these options. All of them are optional.

| Option            | Without it                                                              |
| ----------------- | ----------------------------------------------------------------------- |
| `battery_level`   | 20                                                                      |
| `device_views`    | No device has a view of its own, see [Views](#views)                    |
| `energy_entity`   | The meter in your energy settings, if there is exactly one              |
| `favorites`       | The favorites of the Overview, otherwise up to four things you use most |
| `hidden_areas`    | All rooms are shown                                                     |
| `hidden_devices`  | All devices are shown                                                   |
| `humidity_limits` | 60 % in every room                                                      |
| `ignored_devices` | Needs attention reports all devices                                     |
| `ignored_domains` | Needs attention reports all kinds of devices                            |
| `light_view`      | `auto`, see [Views](#views)                                             |
| `power_entity`    | The power sensor that belongs to the energy meter                       |
| `show_attention`  | Needs attention is shown                                                |
| `weather_entity`  | The first weather entity of your home                                   |
| `weather_view`    | `auto`, today, see [Weather](#weather)                                  |

`hidden_devices` removes a device from Home altogether. `ignored_devices` and `ignored_domains`
only leave it out of Needs attention: its tile stays, and its alarms still show
([details](cards.md)).

To move, add or remove single cards, open the pencil, then the menu (⋮) and **Take control**. Home
becomes a normal dashboard with sections and cards that you edit like any other.

> [!IMPORTANT]
> After that it no longer changes by itself: new devices do not appear, and headings stay in the
> language you had at that moment. To go back, delete the dashboard and add it again.

A room shows up to eight controls, a room with dials two below each; **+2** beside its name leads
to the others. Of a device with several kinds of controls only the main one is shown. A device without
a room is under **No room**, and a helper without a room is left out. Media players are left out as
well.

## Energy

With a meter in your energy settings, Home has a second or third view, **Energy**: the power now, the
energy and cost of a day, week, month or year, the rooms and top devices, and what always runs.
Rooms and top devices need individual devices or several meters. The power figure on Home leads there.

The figures are electricity, counted at your grid meter. There are no views for solar production,
batteries, gas or water; Home Assistant's own Energy dashboard has those. Porcelain only reads your
energy settings.

## Views

Home builds itself, and you can still choose how devices look. In the options of the dashboard,
**View for all lights** (`light_view`) sets one view for every lamp, and **Devices with another view**
(`device_views`) names single devices. A device in the list beats the view for all lights. New
devices appear by themselves either way.

| View     | Shows in a room                                     | For                                       |
| -------- | --------------------------------------------------- | ----------------------------------------- |
| `auto`   | Home as it is: small tiles, and a dial for one lamp | Every device                              |
| `switch` | A large tile with a switch, two rows high           | Lights, switches, input booleans and fans |
| `slider` | A tile with a brightness slider, two rows high      | Lights that can be dimmed                 |
| `dial`   | The dial. Its room moves to the front               | Lights with color or warmth               |

```yaml
strategy:
  device_views:
    - entity: light.bedroom_strip
      view: dial
    - entity: switch.coffee_machine
      view: switch
  light_view: slider
  type: custom:porcelain-home
```

- A view that a device cannot show leaves it `auto`, and the options say which devices that is.
- With `auto` for all lights, Home still gives its one dial by itself. A dial that you choose in the
  list takes its place, so name every lamp that should have one. An entry that gives no dial, such as
  one for a hidden device or for a lamp without color or warmth, leaves the automatic one. To get rid
  of it without another dial, give that lamp another view. With another view for all lights there is
  no automatic dial.
- Several dials of one room stand beside each other, three at most on a wide page.
- A tile beside a taller one may become as high, so that the room has no gap. Such a room holds fewer
  controls.
- A favorite shows its slider when its view is `slider`. Otherwise it keeps its large tile, also with
  a dial, which stands in its room.
- `lamp`, the older option for the dial, still works: that lamp gets the dial in place of the
  automatic one. The options show it in the list.

## Weather

Home shows the weather when your home has a `weather` entity, and nothing about it otherwise. On a
phone it stands above the favorites, after Needs attention; on a wider screen beside them.
**Weather** (`weather_view`) chooses what you see:

| `weather_view`  | Shows                                                           |
| --------------- | --------------------------------------------------------------- |
| `auto`, `today` | Now and the next hours (default)                                |
| `week`          | Now and the next days                                           |
| `badge`         | Only the condition and temperature at the top, beside the power |
| `off`           | No weather                                                      |

The two places are two sections, of which your screen width shows one. After **Take control** you see
both; keep or delete them as you like. The card itself is described in [docs/cards.md](cards.md#weather).

## Where the history comes from

The climate and energy cards read Home Assistant's long-term statistics. Home Assistant keeps them for
good, but only for sensors with a `state_class`, and it adds each hour once that hour is over. That
is why the energy card says until when its figures reach. The bars under the current power come from
the detailed history, which Home Assistant deletes after 10 days unless you change it.

If the power sensor is younger than the time shown, the power card says since when it has readings.

A missing reading stays a gap. A week is compared with the week before only when both have data, and
only up to the same weekday and hour. Only the cards on the Energy tab show money.

Every comparison is a percentage. It is green from 10 % less, amber from 10 % more and red from 50 %
more, where the difference is also large in kWh. Small differences have no color. Without complete
readings before, a card says so, and a period that used next to nothing before reads **not used
before**. The week begins on the day set in your Home Assistant profile.
