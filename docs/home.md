# The Home dashboard

How to add it is in the [README](../README.md#add-it).

## Change it

The pencil opens these options. All of them are optional.

| Option            | Without it                                                                   |
| ----------------- | ---------------------------------------------------------------------------- |
| `battery_level`   | 20                                                                           |
| `energy_entity`   | The meter in your energy settings, if there is exactly one                   |
| `favorites`       | The favorites of the Overview, otherwise up to four things you use most      |
| `hidden_areas`    | All rooms are shown                                                          |
| `hidden_devices`  | All devices are shown                                                        |
| `humidity_limits` | 60 % in every room                                                           |
| `ignored_devices` | Needs attention reports all devices                                          |
| `ignored_domains` | Needs attention reports all kinds of devices                                 |
| `lamp`            | The first favorite or lamp that can change its color or warmth gets the dial |
| `power_entity`    | The power sensor that belongs to the energy meter                            |
| `show_attention`  | Needs attention is shown                                                     |

`hidden_devices` removes a device from Home altogether. `ignored_devices` and `ignored_domains`
only leave it out of Needs attention: its tile stays, and its alarms still show
([details](cards.md)).

To move, add or remove single cards, open the pencil, then the menu (⋮) and **Take control**. Home
becomes a normal dashboard with sections and cards that you edit like any other.

> [!IMPORTANT]
> After that it no longer changes by itself: new devices do not appear, and headings stay in the
> language you had at that moment. To go back, delete the dashboard and add it again.

A room shows up to eight controls, the room with the dial two beside it; **+2** beside its name leads
to the others. Of a device with several kinds of controls only the main one is shown. A device without
a room is under **No room**, and a helper without a room is left out. Media players are left out as
well.

## Where the history comes from

The climate and energy cards read Home Assistant's long-term statistics. Home Assistant keeps them for
good, but only for sensors with a `state_class`, and it adds each hour once that hour is over. That
is why the energy card says until when its figures reach. The bars under the current power come from
the detailed history, which Home Assistant deletes after 10 days unless you change it.

If the power sensor is younger than the time shown, the power card says since when it has readings.

A missing reading stays a gap. A week is compared with the week before only when both have data, and
only up to the same weekday and hour. No card shows a price.
