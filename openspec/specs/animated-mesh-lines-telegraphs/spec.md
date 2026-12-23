# animated-mesh-lines-telegraphs Specification

## Purpose

Show boss attack areas with reusable animated lines that work on both rendering backends.

## Requirements

### Requirement: WebGPU Native Animated Mesh Lines and Telegraphs
The rendering system SHALL provide WebGPU-native animated mesh lines and boss telegraph effects with zero raw GLSL and zero per-frame allocations.

#### Scenario: Sweeping cleave arcs render without raw GLSL
- **Given** an active boss encounter triggering a sweeping cleave arc telegraph
- **When** the telegraph system updates for `1` simulation step
- **Then** `Line2NodeMaterial` updates its TSL attributes without per-frame allocations or raw GLSL shaders

#### Scenario: Concentric halo charge rings resize and dispose cleanly
- **Given** concentric halo charge rings active in the view
- **When** the viewport resizes or the telegraph is disposed
- **Then** `resize()` updates geometry correctly and `dispose()` cleans up buffers idempotently without memory leaks
