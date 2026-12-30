"""The worn look of every paint: chips to bare metal on edges, scratches, dirt in the hollows. Adds no hue of its own.

`surface(key)` gives one material with an emission node per pass of the bake (forge.py).
"""
import json

import bpy
from kit import HERE, PAINTS, lin

LIB = HERE.parents[2] / "assets-src/materials"
TILES = {e["name"]: e for e in json.loads((LIB / "materials.json").read_text())["materials"]}
BARE, INK = 0x8B9096, 0x101215


def surface(key):
    colour, tile, rough0, metal0, light = PAINTS[key]
    mat = bpy.data.materials.new(key)
    mat.use_nodes = True
    t = mat.node_tree
    t.nodes.clear()
    N, L = t.nodes.new, t.links.new

    def put(v, socket):
        if hasattr(v, "node"):
            L(v, socket)
        else:
            socket.default_value = v

    def math(op, a, b=0.0, clamp=True):
        n = N("ShaderNodeMath")
        n.operation, n.use_clamp = op, clamp
        put(a, n.inputs[0])
        put(b, n.inputs[1])
        return n.outputs[0]

    def mix(f, a, b):
        n = N("ShaderNodeMix")
        n.data_type = "RGBA"
        for i, v in ((0, f), (6, a), (7, b)):
            put(v, n.inputs[i])
        return n.outputs[2]

    def blend(a, b, f):
        return math("ADD", math("MULTIPLY", a, math("SUBTRACT", 1.0, f)), math("MULTIPLY", b, f))

    geo = N("ShaderNodeNewGeometry")
    at = N("ShaderNodeVectorMath")
    at.operation = "SCALE"
    at.inputs[3].default_value = 1.0
    L(geo.outputs["Position"], at.inputs[0])

    def noise(size, detail=5, stretch=None):
        n = N("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = size, detail
        p = at.outputs[0]
        if stretch:
            v = N("ShaderNodeVectorMath")
            v.operation = "MULTIPLY"
            L(p, v.inputs[0])
            v.inputs[1].default_value = stretch
            p = v.outputs[0]
        L(p, n.inputs["Vector"])
        return n.outputs[0]

    def tex(kind, size=.2):
        scale = N("ShaderNodeVectorMath")
        scale.operation = "SCALE"
        scale.inputs[3].default_value = 1 / size
        L(at.outputs[0], scale.inputs[0])
        n = N("ShaderNodeTexImage")
        n.image = bpy.data.images.load(str(LIB / tile / f"{kind}.webp"), check_existing=True)
        n.image.colorspace_settings.name = "Non-Color"
        n.projection, n.projection_blend = "BOX", .25
        L(scale.outputs[0], n.inputs[0])
        return n.outputs[0]

    out = N("ShaderNodeOutputMaterial")
    bsdf = N("ShaderNodeBsdfPrincipled")
    col = (*lin(colour), 1)
    if light:
        value, r, metal = col, .4, 0.0
    elif not tile:
        value, r, metal = col, rough0, metal0
    else:
        ao = N("ShaderNodeAmbientOcclusion")
        ao.inputs["Distance"].default_value, ao.samples = .02, 6
        hollow = math("SUBTRACT", 1.0, ao.outputs["AO"])
        dirt = math("MULTIPLY", math("MULTIPLY", hollow, noise(55)), 2.3)
        bev = N("ShaderNodeBevel")
        bev.inputs["Radius"].default_value, bev.samples = .003, 4
        dot = N("ShaderNodeVectorMath")
        dot.operation = "DOT_PRODUCT"
        L(bev.outputs[0], dot.inputs[0])
        L(geo.outputs["Normal"], dot.inputs[1])
        soft = key in ("rubber", "rib")
        # Rubbed in patches along the edges; hands and floor leave long scratches; enamel comes off in flakes.
        edge = math("MULTIPLY", math("SUBTRACT", 1.0, dot.outputs["Value"]), 12.0)
        edge = math("MULTIPLY", edge, math("SUBTRACT", math("MULTIPLY", noise(75), 3.8), 1.0))
        scratch = math("MULTIPLY", math("SUBTRACT", noise(24, 3, (.35, 6.5, 6.5)), .635), 11.0)
        flake = math("MULTIPLY", math("MULTIPLY", math("SUBTRACT", noise(44, 9), .575), 22.0), math("MULTIPLY", math("SUBTRACT", noise(9, 3), .47), 7.0))
        wear = math("MULTIPLY", edge, .3) if soft else math("MAXIMUM", edge, math("MAXIMUM", math("MULTIPLY", scratch, .6), flake))
        stain = math("MULTIPLY", math("SUBTRACT", noise(13, 7, (1.0, 1.0, .45)), .5), 1.9)
        dirt = math("MAXIMUM", dirt, stain)
        grey = tex("grey")
        shade = math("ADD", math("MULTIPLY", grey, 1.0), .72, False)
        drift = math("ADD", math("MULTIPLY", noise(5, 3), .8), .72, False)  # no two spots of a shell are equally bright
        n = N("ShaderNodeVectorMath")
        n.operation = "SCALE"
        n.inputs[0].default_value = col[:3]
        L(math("MULTIPLY", shade, drift, False), n.inputs[3])
        value = mix(math("MULTIPLY", dirt, .8), mix(wear, n.outputs[0], (*lin(BARE), 1)), (*lin(INK), 1))
        r = math("ADD", rough0 * .55, math("MULTIPLY", tex("roughness"), .45 * rough0 / .5))
        r = blend(blend(r, .3, wear), .86, math("MULTIPLY", dirt, .85))
        metal = math("MULTIPLY", blend(metal0, 1.0, wear), math("SUBTRACT", 1.0, math("MULTIPLY", dirt, .8)))
        b = N("ShaderNodeBump")
        b.inputs["Strength"].default_value, b.inputs["Distance"].default_value = .55, .0014
        L(math("SUBTRACT", grey, math("MULTIPLY", wear, .55), False), b.inputs["Height"])
        L(b.outputs[0], bsdf.inputs["Normal"])
    put(value, bsdf.inputs["Base Color"])
    put(r, bsdf.inputs["Roughness"])
    put(metal, bsdf.inputs["Metallic"])
    if light:
        bsdf.inputs["Emission Color"].default_value, bsdf.inputs["Emission Strength"].default_value = col, light
    mask = N("ShaderNodeCombineColor")
    for i, v in enumerate((r, metal, 1.0 if light else 0.0)):
        put(v, mask.inputs[i])
    fine = N("ShaderNodeGamma")  # dark enamel would have six steps in a linear picture of 8 bits; pack.mjs undoes it
    put(value, fine.inputs[0])
    fine.inputs[1].default_value = 1 / 2.2
    for name, v in (("colour", fine.outputs[0]), ("mask", mask.outputs[0])):
        e = N("ShaderNodeEmission")
        e.name = name
        put(v, e.inputs[0])
    bsdf.name, out.name = "real", "out"
    L(bsdf.outputs[0], out.inputs[0])
    return mat
