"""Agent entrypoint layer for CLI diagnostics and future LiveKit worker wiring.

Import symbols directly from ``ducky_agent.agent.worker`` to avoid eager-import
warnings when invoking ``python -m ducky_agent.agent.worker``.
"""

__all__: list[str] = []
