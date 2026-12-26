# Baut src/daten/foto.bin: Bild-Teil von TinyCLIP (MIT-Lizenz, wkcn/TinyCLIP-ViT-8M-16-Text-3M-YFCC15M) in 8 Bit plus die Motive als fertige Zahlen.
# Braucht torch und transformers. Motive ändern: hier in M, danach neu bauen. Welche Aufgabe was sehen will, steht in fotoki.js.
import json, struct, sys, numpy as np, torch
from transformers import CLIPModel, CLIPProcessor
M = json.load(open('src/daten/foto_motive.json', encoding='utf-8'))
Q = sys.argv[1] if len(sys.argv) > 1 else 'wkcn/TinyCLIP-ViT-8M-16-Text-3M-YFCC15M'
m = CLIPModel.from_pretrained(Q).eval(); p = CLIPProcessor.from_pretrained(Q)
kopf, daten = [], bytearray()
def dazu(name, a, q8):
    global daten
    a = np.asarray(a, dtype=np.float32); e = {'n': name, 's': list(a.shape)}
    if q8:
        sc = np.abs(a).max(1) / 127; sc[sc == 0] = 1; e['o'] = len(daten); daten += np.clip(np.round(a / sc[:, None]), -127, 127).astype(np.int8).tobytes()
        while len(daten) % 4: daten.append(0)
        e['c'] = len(daten); daten += sc.astype(np.float32).tobytes()
    else: e['o'] = len(daten); daten += a.tobytes()
    kopf.append(e)
s = {k: v.numpy() for k, v in m.state_dict().items()}; v = 'vision_model.'
dazu('cls', s[v + 'embeddings.class_embedding'], 0); dazu('pos', s[v + 'embeddings.position_embedding.weight'], 0); dazu('pat', s[v + 'embeddings.patch_embedding.weight'].reshape(256, -1), 1)
for n, k in (('pre', 'pre_layrnorm'), ('post', 'post_layernorm')): dazu(n + 'w', s[v + k + '.weight'], 0); dazu(n + 'b', s[v + k + '.bias'], 0)
for i in range(m.config.vision_config.num_hidden_layers):
    L = v + 'encoder.layers.%d.' % i
    for n, k in (('q', 'self_attn.q_proj'), ('k', 'self_attn.k_proj'), ('v', 'self_attn.v_proj'), ('o', 'self_attn.out_proj'), ('f', 'mlp.fc1'), ('g', 'mlp.fc2')): dazu(n + str(i), s[L + k + '.weight'], 1); dazu(n + 'b' + str(i), s[L + k + '.bias'], 0)
    for n, k in (('1', 'layer_norm1'), ('2', 'layer_norm2')): dazu('n' + n + 'w' + str(i), s[L + k + '.weight'], 0); dazu('n' + n + 'b' + str(i), s[L + k + '.bias'], 0)
dazu('proj', s['visual_projection.weight'], 1)
T, idx = [], []
with torch.no_grad():
    for j, (i, texte) in enumerate(M.items()):
        t = m.get_text_features(**p(text=texte, return_tensors='pt', padding=True)); t = getattr(t, 'pooler_output', t); T.append((t / t.norm(dim=-1, keepdim=True)).numpy()); idx += [j] * len(texte)
dazu('text', np.concatenate(T), 1)
h = json.dumps({'t': kopf, 'motive': list(M), 'idx': idx}).encode()
while (len(h) + 4) % 4: h += b' '
open('src/daten/foto.bin', 'wb').write(struct.pack('<I', len(h)) + h + bytes(daten)); print(round((len(h) + len(daten)) / 1e6, 1), 'MB')
