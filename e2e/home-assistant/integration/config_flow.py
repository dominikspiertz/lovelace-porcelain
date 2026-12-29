"""Starts the made-up home from one line in configuration.yaml."""

from homeassistant.config_entries import ConfigFlow, ConfigFlowResult

from .entity import DOMAIN


class DemoFlow(ConfigFlow, domain=DOMAIN):
    """Create the single entry without asking anything."""

    async def async_step_import(self, _: None) -> ConfigFlowResult:
        """Create the entry."""
        return self.async_create_entry(data={}, title="Made-up home")
