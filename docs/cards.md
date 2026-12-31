# The cards

All cards are in the card picker, and those with options have a visual editor. `stats` and a `name`
per language are written in YAML.

| Card                              | Options                                                                                                 | Shows                                                                                             |
| --------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `custom:porcelain-attention`      | `battery_level` (default 20), `hidden_devices`, `ignored_devices`, `ignored_domains`, `humidity_limits` | Alarms, weak batteries, silent devices and very humid or dry rooms. Hidden while there is nothing |
| `custom:porcelain-climate`        | `areas`, `humidity_limits`                                                                              | Temperature and humidity of every room over 24 h, a week or a month                               |
| `custom:porcelain-consumers`      | `entities`, `max` (default 8)                                                                           | The devices that used the most energy                                                             |
| `custom:porcelain-devices`        | `battery_level` (default 20), `hidden_devices`                                                          | All devices by room, first those that need attention                                              |
| `custom:porcelain-dial`           | `entity`, `name`, `stats`                                                                               | A lamp: color or warmth, and glow, as far as it supports them                                     |
| `custom:porcelain-energy`         | `entity`, `name`                                                                                        | Energy this week against last week                                                                |
| `custom:porcelain-energy-history` | `entity`                                                                                                | Energy over 24 h, 30 days or 12 months, with the average                                          |
| `custom:porcelain-greeting`       | none                                                                                                    | Day and greeting                                                                                  |
| `custom:porcelain-heading`        | `name`, `period`, `plain`                                                                               | A section heading                                                                                 |
| `custom:porcelain-power`          | `entity`, `name`, `hours_to_show` (default 6), `show_figures`                                           | Power now and its recent history                                                                  |
| `custom:porcelain-ranking`        | `by`: `device` (default) or `room`                                                                      | Who used the most in the chosen period                                                            |
| `custom:porcelain-rooms`          | `areas`, `humidity_limits`                                                                              | Temperature and humidity of every room now                                                        |
| `custom:porcelain-standby`        | none                                                                                                    | An estimate of what runs all the time                                                             |
| `custom:porcelain-tile`           | `entity`, `name`, `icon`, `humidity_limit`, `view`                                                      | A state or reading, or a device in another [view](#views). Tap for details                        |
| `custom:porcelain-usage`          | none                                                                                                    | Energy and cost of a day, week, month or year                                                     |
| `custom:porcelain-weather`        | `entity`, `name`, `view`                                                                                | The weather now, the next hours and rain, or the week. Tap for details                            |

```yaml
entity: light.office_desk
name: Desk lamp
stats:
  - entity: sensor.office_temperature
    name: Room
type: custom:porcelain-dial
```

- **Attention:** alarms are smoke, gas, carbon monoxide and moisture sensors that are on. The three most
  urgent entries are shown first, the others after a tap. A device in `hidden_devices` is left out
  altogether. A device in `ignored_devices`, or of a kind in `ignored_domains`, no longer reports a weak
  battery or silence, but its alarms still show, and so do humid and dry rooms. The kind of a device is
  the domain of its main control: a plug that also measures power is a `switch`, a bulb a `light`.

```yaml
ignored_domains:
  - light
type: custom:porcelain-attention
```

- **Dial:** on a touch screen, drag or tap the ring. The knob in the middle scrolls the page, so the
  lamp does not change by accident. Arrow keys work too. The switch turns the lamp on and off, and
  the name opens all its settings. A lamp with warmth shows on its ring the color of each Kelvin it
  can do. A lamp with color gets color instead of warmth, with the hue in degrees; the button above
  the ring turns it white, and while it shines white the dial says White instead of a hue.
- **Tile:** fans, lights, switches, input booleans and vacuums that can start and return get a switch.
- **Rooms and climate:** without `areas` they show every room with a reading. If a room has no chosen
  sensor but exactly one that fits, that one is used.
- **Climate:** all rooms are drawn to the same scale, each around its own middle, so a restless curve is
  a restless room. A month shows the lowest to the highest reading of each day. While a room is above
  its humidity limit, its name says for how many hours in a row: above the limit in amber, or, once it
  is more than 10 % above it, above that in red. Only the hours of the stage it is in now count, from
  the hourly readings in the range shown. Another stage or a missing hour starts the count again.
- **Climate and energy history:** move along a chart with the mouse, a finger or the arrow keys to read
  any point in time. The page still scrolls up and down under the finger.
- **Energy history:** the average leaves out the running day or month and the one in which the readings
  began.
- **Power and energy:** `navigation_path` sets where a tap leads instead of the details.
- **Energy used, ranking and always running:** they read the energy settings and never change them.
  The cards on one page share the chosen period; a heading with `period: true` names it. Money comes
  from the costs that Home Assistant recorded, so a new price does not change the past. A device has no
  recorded cost and gets the average price of the grid. Always running takes of each full day the three
  quietest hours and then the middle of the last 30 days, at least three days.
- **Consumers:** without `entities` they are the devices of the energy dashboard.
- **Devices:** a device is unavailable when none of its entities answers. Services such as the backup
  are left out, and so is every device id in `hidden_devices`. The list puts almost empty batteries
  (10 % or less) first, then unavailable devices, then low batteries.
- **Icons:** Porcelain brings its own icons, drawn in lines. A tile picks the one that fits its entity.
  They are also in the icon picker of every Home Assistant card, under `porcelain:`, so
  `porcelain:kettle` works anywhere. Every `mdi:` name works too, but those icons are filled.
- **Humidity** is colored only when it is off: amber below 40 % or above 60 %, red below 30 % or
  above 70 %. A room that is humid by nature can have its own limit; red then starts 10 % above it:

```yaml
humidity_limits:
  - area: bathroom
    limit: 70
type: custom:porcelain-climate
```

## Views

A tile can show a device in another view. Choose it under **View** in the card editor, or pick the
entity in the card picker: from Home Assistant 2026.6 on it suggests a Porcelain tile in every view
the device can be shown in.

| `view`   | Shows                                                    | For                                       |
| -------- | -------------------------------------------------------- | ----------------------------------------- |
| `auto`   | The tile as it is, with a switch where it fits (default) | Every entity                              |
| `switch` | The tile with its switch                                 | Lights, switches, input booleans and fans |
| `slider` | Home Assistant's own tile with a brightness slider       | Lights that can be dimmed                 |
| `dial`   | The dial of the lamp, without `stats`                    | Lights with color or warmth               |

A view that a device cannot show leaves the tile as it is with `auto`. `icon` and `humidity_limit` do
not apply to the dial.

```yaml
entity: light.office_desk
type: custom:porcelain-tile
view: dial
```

## Weather

`custom:porcelain-weather` reads one `weather` entity and its forecasts. A tap opens Home Assistant's
own dialog of the entity.

| `view`  | Shows                                                                               |
| ------- | ----------------------------------------------------------------------------------- |
| `auto`  | The same as `today` (default)                                                       |
| `today` | Now, today's high, low and rain, and the next eight hours with temperature and rain |
| `week`  | Now and up to seven days with rain and temperatures from low to high                |

```yaml
entity: weather.home
type: custom:porcelain-weather
view: week
```

- What the entity does not deliver is left out: without hourly forecasts there is no chart, without
  daily ones no week, high or low, and without amounts no rain figures. Forecasts twice a day are not
  used.
- The sentence about rain appears only when the hourly forecast gives an amount for every hour and
  agrees with the current condition. It says nothing about snow or hail.

## Names in several languages

Every `name` also accepts one text per language:

```yaml
name:
  de: Büro
  en: Office
```
