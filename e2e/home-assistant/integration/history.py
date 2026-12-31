"""Writes the made-up past into the long-term statistics, where a real home needs weeks for it."""

from collections.abc import Callable
from datetime import datetime, timedelta

from homeassistant.components.recorder import get_instance
from homeassistant.components.recorder.db_schema import StatisticsShortTerm
from homeassistant.components.recorder.models import (
    StatisticData,
    StatisticMeanType,
    StatisticMetaData,
)
from homeassistant.components.recorder.statistics import async_import_statistics
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .model import CONSUMERS, HOUR, PRICE, ROOMS, START, EnergyMeter

SAMPLES = 4


def _metadata(key: str, unit: str, unit_class: str | None, *, has_sum: bool = False) -> StatisticMetaData:
    return StatisticMetaData(
        has_sum=has_sum,
        mean_type=StatisticMeanType.NONE if has_sum else StatisticMeanType.ARITHMETIC,
        name=None,
        source="recorder",
        statistic_id=f"sensor.{key}",
        unit_class=unit_class,
        unit_of_measurement=unit,
    )


def _write_climate(hass: HomeAssistant, hours: list[datetime]) -> None:
    for key, room in ROOMS.items():
        readings = [(f"{key}_temperature", "°C", "temperature", room.temperature_at)]
        if room.humidity is not None:
            readings.append((f"{key}_humidity", "%", "unitless", room.humidity_at))

        for sensor, unit, unit_class, read in readings:
            rows = []
            for hour in hours:
                if room.is_offline_at(hour):
                    continue
                values = [read(hour + HOUR / SAMPLES * index) for index in range(SAMPLES)]
                mean = sum(values) / SAMPLES
                rows.append(
                    StatisticData(max=max(values), mean=mean, min=min(values), start=hour)
                )
            async_import_statistics(hass, _metadata(sensor, unit, unit_class), rows)


def _write_sum(
    hass: HomeAssistant,
    metadata: StatisticMetaData,
    hours: list[datetime],
    read: Callable[[datetime], float],
) -> None:
    """Write a meter that only counts up. The time of its reader only moves forward."""
    now = dt_util.utcnow()
    five_minutes = now.replace(minute=now.minute // 5 * 5, second=0, microsecond=0)
    readings = [(hour, read(hour + HOUR)) for hour in hours]
    async_import_statistics(
        hass,
        metadata,
        [StatisticData(start=hour, state=total, sum=total) for hour, total in readings],
    )
    # Home Assistant continues the sum from the newest short-term row. Without one it would
    # start again at zero and the running hour would show a large negative use.
    total = read(five_minutes)
    get_instance(hass).async_import_statistics(
        metadata,
        [StatisticData(start=five_minutes - timedelta(minutes=5), state=total, sum=total)],
        StatisticsShortTerm,
    )


def _write_energy(hass: HomeAssistant, hours: list[datetime]) -> None:
    for key in ("home", *CONSUMERS):
        metadata = _metadata(f"{key}_energy", "kWh", "energy", has_sum=True)
        _write_sum(hass, metadata, hours, EnergyMeter(key))


def _write_cost(hass: HomeAssistant, hours: list[datetime]) -> None:
    """Write what the grid meter cost, under the name of the sensor that Home Assistant adds."""
    meter = EnergyMeter("home")
    metadata = _metadata("home_energy_cost", "EUR", None, has_sum=True)
    _write_sum(hass, metadata, hours, lambda at: round(meter(at) * PRICE, 4))


async def write_history(hass: HomeAssistant) -> None:
    """Write all complete hours until now. Rows that exist are written again with the same values."""
    count = (dt_util.utcnow() - START) // HOUR
    hours = [START + HOUR * index for index in range(count)]
    _write_climate(hass, hours)
    _write_energy(hass, hours)
    _write_cost(hass, hours)
