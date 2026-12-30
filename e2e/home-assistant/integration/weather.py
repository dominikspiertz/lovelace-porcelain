"""A made-up weather: rain for six hours from now, then dry, and six days."""

from datetime import timedelta

from homeassistant.components.weather import Forecast, WeatherEntity, WeatherEntityFeature
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import UnitOfPrecipitationDepth, UnitOfTemperature
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.util import dt as dt_util

# Condition, temperature and rain of every hour, from the one that is running now.
HOURS = [
    ("rainy", 8.7, 0.7),
    ("rainy", 8.5, 0.9),
    ("rainy", 8.4, 0.8),
    ("rainy", 8.2, 1.0),
    ("rainy", 8.2, 0.8),
    ("rainy", 8.1, 1.1),
    ("cloudy", 7.0, 0.0),
    ("partlycloudy", 7.4, 0.0),
    ("partlycloudy", 7.5, 0.0),
    ("partlycloudy", 7.6, 0.0),
]

# Condition, high, low and rain of every day, from today.
DAYS = [
    ("rainy", 9, 8, 6.7),
    ("partlycloudy", 8, 4, 3.6),
    ("rainy", 5, 3, 13.4),
    ("partlycloudy", 3, 1, 1.9),
    ("cloudy", 4, 3, 0.5),
    ("partlycloudy", 5, 1, 0.3),
]


class Weather(WeatherEntity):
    """The weather of the made-up home, without a device: it stands in no room."""

    _attr_condition = "rainy"
    _attr_name = "Home"
    _attr_native_precipitation_unit = UnitOfPrecipitationDepth.MILLIMETERS
    _attr_native_temperature = 8.7
    _attr_native_temperature_unit = UnitOfTemperature.CELSIUS
    _attr_should_poll = False
    _attr_supported_features = (
        WeatherEntityFeature.FORECAST_DAILY | WeatherEntityFeature.FORECAST_HOURLY
    )
    _attr_unique_id = "home"
    entity_id = "weather.home"

    async def async_forecast_daily(self) -> list[Forecast]:
        """Return today and the five days after it."""
        noon = dt_util.start_of_local_day() + timedelta(hours=12)

        return [
            Forecast(
                condition=condition,
                datetime=(noon + timedelta(days=day)).isoformat(),
                native_precipitation=rain,
                native_temperature=high,
                native_templow=low,
            )
            for day, (condition, high, low, rain) in enumerate(DAYS)
        ]

    async def async_forecast_hourly(self) -> list[Forecast]:
        """Return the running hour and those after it."""
        hour = dt_util.utcnow().replace(minute=0, second=0, microsecond=0)

        return [
            Forecast(
                condition=condition,
                datetime=(hour + timedelta(hours=offset)).isoformat(),
                native_precipitation=rain,
                native_temperature=temperature,
            )
            for offset, (condition, temperature, rain) in enumerate(HOURS)
        ]


async def async_setup_entry(
    _: HomeAssistant, __: ConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    """Create the weather."""
    async_add_entities([Weather()])
