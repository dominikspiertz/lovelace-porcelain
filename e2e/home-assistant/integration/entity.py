"""What all made-up entities share."""

from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.entity import Entity

DOMAIN = "porcelain_e2e"


class MadeUpEntity(Entity):
    """An entity with a fixed id that belongs to a device in a room."""

    _attr_has_entity_name = True
    _attr_should_poll = False

    def __init__(self, entity_id: str, area: str | None, name: str, device: str = "") -> None:
        """Without a device the entity is the only one of its own."""
        key = entity_id.split(".")[1]
        self.entity_id = entity_id
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, device or key)},
            manufacturer="Made up",
            name=name,
            suggested_area=area,
        )
        self._attr_unique_id = key
