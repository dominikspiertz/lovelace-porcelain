"""The made-up readings.

Every value is a function of the time alone, so the past can be written in one go and the live
sensors continue it without a jump.
"""

import os
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from math import exp, pi, sin

from homeassistant.util import dt as dt_util

HOUR = timedelta(hours=1)

# When the made-up past begins and the meters start at zero. A fixed day, so that a restart does not
# turn a meter back.
START = datetime(2026, 10, 1, tzinfo=UTC)

# Euros of a kWh. create-home.ts puts the same price into the energy settings.
PRICE = 0.32

# Set by `bun run screenshots` for the pictures of README.md. The home then shows every state there
# is, the same on every day: rooms too humid and too dry, devices that used far more, more and less
# than before, alarms and colored lamps. The tests never set it.
PICTURES = bool(os.environ.get("PORCELAIN_PICTURES"))

# What the devices use in a week of the pictures, measured against the week before.
PICTURE_TRENDS = {
    "gaming_pc": 0.65,
    "kitchen_water_cooker": 0.6,
    "thermomix": 1.7,
    "waterboiler": 1.6,
}
PICTURE_HUMIDITY = {"bathroom": 74, "bedroom": 64, "living_room": 36, "office": 27}


def _noise(seed: float) -> float:
    """Return a repeatable number between 0 and 1."""
    return (sin(seed * 12.9898) * 43758.5453) % 1


def _hour(at: datetime) -> float:
    local = dt_util.as_local(at)
    return local.hour + local.minute / 60


def _days(at: datetime) -> float:
    return at.timestamp() / 86400


def _bump(hour: float, middle: float, width: float) -> float:
    """Rise and fall once around an hour of the day."""
    return exp(-(((hour - middle) / width) ** 2))


@dataclass(frozen=True)
class Room:
    """One room with its made-up climate."""

    battery: int
    humidity: float | None
    name: str
    temperature: float
    is_wet: bool = False
    offline_days_ago: tuple[int, int] | None = None

    def temperature_at(self, at: datetime) -> float:
        """Return degrees Celsius: warmer in the evening, with a slow drift over weeks."""
        daily = 0.9 * sin((_hour(at) - 11) / 24 * 2 * pi)
        drift = 0.7 * sin(_days(at) / 9 + self.temperature)
        shower = 1.6 * self._shower(at)
        return round(self.temperature + daily + drift + shower, 1)

    def humidity_at(self, at: datetime) -> float:
        """Return percent."""
        if PICTURES:
            wave = 1.5 * sin((_hour(at) - 3) / 24 * 2 * pi)
            return round(PICTURE_HUMIDITY[self.name.lower().replace(" ", "_")] + wave)

        daily = 2.5 * sin((_hour(at) - 3) / 24 * 2 * pi)
        drift = 4 * sin(_days(at) / 5 + self.temperature)
        return round((self.humidity or 0) + daily + drift + 21 * self._shower(at))

    def is_offline_at(self, at: datetime) -> bool:
        """Leave a hole in the past, because real sensors do."""
        if self.offline_days_ago is None:
            return False

        first, last = self.offline_days_ago
        return first >= (dt_util.now() - at).days >= last

    def _shower(self, at: datetime) -> float:
        if not self.is_wet:
            return 0

        return max(_bump(_hour(at), 7.5, 1.3), 0.7 * _bump(_hour(at), 21.5, 1.1))


ROOMS = {
    "bathroom": Room(battery=14, humidity=53, is_wet=True, name="Bathroom", temperature=22.4),
    "bedroom": Room(
        battery=58, humidity=57, name="Bedroom", offline_days_ago=(5, 4), temperature=18.3
    ),
    "kitchen": Room(battery=83, humidity=None, name="Kitchen", temperature=20.9),
    "living_room": Room(battery=64, humidity=58, name="Living Room", temperature=20.6),
    "office": Room(battery=78, humidity=49, name="Office", temperature=21.3),
}


def _gaming(hour: float, weekday: int) -> float:
    return 4 + (420 if weekday >= 4 else 210) * _bump(hour, 20.5, 2.2)


# The room, the name and the watts by hour of the day and weekday. None is ever at 0: a real device
# draws a little while it waits.
CONSUMERS: dict[str, tuple[str, str, Callable[[float, int], float]]] = {
    "desk_lamp": (
        "Office",
        "Desk lamp",
        lambda hour, weekday: 9 if weekday < 5 and 8 <= hour < 18 else 0.4,
    ),
    "gaming_pc": ("Office", "Gaming PC", _gaming),
    "kitchen_water_cooker": (
        "Kitchen",
        "Kettle",
        lambda hour, _: 0.5 + 260 * _bump(hour, 7, 0.8) + 180 * _bump(hour, 16, 0.8),
    ),
    "thermomix": ("Kitchen", "Thermomix", lambda hour, _: 1.5 + 240 * _bump(hour, 18.5, 0.9)),
    "toaster": (
        "Kitchen",
        "Toaster",
        lambda hour, weekday: 0.6 + 210 * _bump(hour, 9 if weekday > 4 else 7, 0.7),
    ),
    "waterboiler": (
        "Kitchen",
        "Water boiler",
        lambda hour, _: 90 + 520 * _bump(hour, 6.5, 1.2) + 380 * _bump(hour, 21, 1.4),
    ),
}


def _trend(consumer: str, local: datetime) -> float:
    """Return the factor of a week of the pictures: one step more for each of the last two weeks."""
    this_monday = dt_util.now().toordinal() - dt_util.now().weekday()
    weeks_ago = (this_monday - local.toordinal() + 6) // 7
    return PICTURE_TRENDS.get(consumer, 1) ** max(0, 2 - weeks_ago)


def watts(consumer: str, at: datetime) -> float:
    """Return the mean power during the hour that contains the time."""
    local = dt_util.as_local(at)
    hour = local.replace(minute=0, second=0, microsecond=0)
    day = local.toordinal()

    if PICTURES:
        swing = _trend(consumer, local)
    else:
        swing = (0.7 + 0.6 * _noise(hour.timestamp() / 3600 + len(consumer))) * (
            0.6 + 0.5 * _noise(day) + 0.3 * _noise(day // 7)
        )

    if consumer == "home":
        rest = (150 + 160 * _bump(hour.hour, 19, 3)) * swing
        return rest + sum(watts(key, at) for key in CONSUMERS)

    return CONSUMERS[consumer][2](hour.hour, hour.weekday()) * swing


class EnergyMeter:
    """Adds up the power of one consumer since the made-up past began."""

    def __init__(self, consumer: str) -> None:
        """Start at zero."""
        self._consumer = consumer
        self._hour = START
        self._kwh = 0.0

    def __call__(self, at: datetime) -> float:
        """Return the kWh used until then. The time only moves forward."""
        while self._hour + HOUR <= at:
            self._kwh += watts(self._consumer, self._hour) / 1000
            self._hour += HOUR

        share = (at - self._hour) / HOUR
        return round(self._kwh + watts(self._consumer, self._hour) / 1000 * share, 3)
