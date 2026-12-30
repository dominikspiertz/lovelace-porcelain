"""For the e2e tests only: a made-up home with rooms, devices and several weeks of history.

Home Assistant wants one file for each kind of entity. The readings are in model.py.
"""

from homeassistant.config_entries import SOURCE_IMPORT, ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.typing import ConfigType

from .entity import DOMAIN
from .history import write_history

# In this order on the page. Otherwise the kind of entity that starts first would decide.
AREAS = ["Living Room", "Kitchen", "Bedroom", "Office", "Dining Room", "Hallway", "Bathroom"]

PLATFORMS = [
    Platform.BINARY_SENSOR,
    Platform.CLIMATE,
    Platform.COVER,
    Platform.LIGHT,
    Platform.SENSOR,
    Platform.SWITCH,
    Platform.VACUUM,
    Platform.WEATHER,
]


async def async_setup(hass: HomeAssistant, _: ConfigType) -> bool:
    """Create the config entry on the first start: only an entry can have devices."""
    if not hass.config_entries.async_entries(DOMAIN):
        hass.async_create_task(
            hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_IMPORT})
        )

    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Create the rooms, the devices and, once everything is running, their past."""
    areas = area_registry.async_get(hass)

    for name in AREAS:
        areas.async_get_or_create(name)

    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    entry.async_on_unload(async_at_started(hass, write_history))

    return True
