#!/usr/bin/env python3
"""Riduce e impacchetta: python3 pack_nature.py cartella_bake cartella_modelli tex_del_gioco"""
import sys, glob, numpy as np; from PIL import Image; from scipy.ndimage import distance_transform_edt as edt
B, T, O = sys.argv[1:4]
def bleed(im):   # estende i colori sotto la trasparenza: niente aloni scuri ai bordi
    a = np.asarray(im.convert('RGBA')).copy(); m = a[..., 3] > 100; i = edt(~m, return_distances=False, return_indices=True); a[..., :3] = a[..., :3][tuple(i)]; return Image.fromarray(a)
def small(im, s):   # riduzione premoltiplicata
    a = np.asarray(im.convert('RGBA')).astype(np.float32) / 255; a[..., :3] *= a[..., 3:]; c = [np.asarray(Image.fromarray(a[..., k]).resize(s, Image.LANCZOS)) for k in range(4)]; al = np.clip(c[3], 0, 1); r = np.stack([np.clip(x / np.maximum(al, .02), 0, 1) for x in c[:3]] + [al], -1); return Image.fromarray((r * 255).astype(np.uint8))
F = sorted(glob.glob(B + '/p??.png')); W, H = 88, 168; at = Image.new('RGBA', (W * 30, H * len(F)))
for i, f in enumerate(F): at.paste(small(Image.open(f), (W * 30, H)), (0, i * H))
bleed(at).save(O + '/people.webp', quality=82, alpha_quality=80, method=6, exact=True)
bleed(small(Image.open(B + '/leaf.png'), (1024, 1024))).save(O + '/leaf.webp', quality=80, alpha_quality=75, method=6, exact=True)
bleed(small(Image.open(T + '/palm_Tree_1Mat.png'), (512, 512))).save(O + '/frond.webp', quality=82, alpha_quality=80, method=6, exact=True)
b = Image.new('RGB', (1024, 512)); b.paste(Image.open(T + '/palm_Tree_0Mat.png').convert('RGB').resize((512, 512), Image.LANCZOS), (0, 0)); b.paste(Image.open(T + '/island_tree_02/textures/island_tree_02_diff_1k.jpg').resize((512, 512), Image.LANCZOS), (512, 0)); b.crop((0, 0, 512, 512)).save(O + '/bark_p.jpg', quality=80); b.crop((512, 0, 1024, 512)).save(O + '/bark_t.jpg', quality=80)
