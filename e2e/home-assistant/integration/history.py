"""Writes the made-up past into the long-term statistics, where a real home needs weeks for it."""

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

from .model import CONSUMERS, HOUR, ROOMS, START, EnergyMeter

SAMPLES = 4


def _metadata(key: str, unit: str, unit_class: str, *, has_sum: bool = False) -> StatisticMetaData:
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


def _write_energy(hass: HomeAssistant, hours: list[datetime]) -> None:
    now = dt_util.utcnow()
    five_minutes = now.replace(minute=now.minute // 5 * 5, second=0, microsecond=0)

    for key in ("home", *CONSUMERS):
        meter = EnergyMeter(key)
        metadata = _metadata(f"{key}_energy", "kWh", "energy", has_sum=True)
        readings = [(hour, meter(hour + HOUR)) for hour in hours]
        async_import_statistics(
            hass, metadata, [StatisticData(start=hour, state=kwh, sum=kwh) for hour, kwh in readings]
        )
        # Home Assistant continues the sum from the newest short-term row. Without one it would
        # start again at zero and the running hour would show a large negative use.
        kwh = meter(five_minutes)
        get_instance(hass).async_import_statistics(
            metadata,
            [StatisticData(start=five_minutes - timedelta(minutes=5), state=kwh, sum=kwh)],
            StatisticsShortTerm,
        )


async def write_history(hass: HomeAssistant) -> None:
    """Write all complete hours until now. Rows that exist are written again with the same values."""
    count = (dt_util.utcnow() - START) // HOUR
    hours = [START + HOUR * index for index in range(count)]
    _write_climate(hass, hours)
    _write_energy(hass, hours)
