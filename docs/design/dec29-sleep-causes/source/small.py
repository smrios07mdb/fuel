# Brings the pictures of docs/design/dec29-sleep-causes/ to 256 colours, about a quarter of the size. Needs Pillow 13.0.0, the version
# in requirements.txt beside this file: another may pick other colours.
import glob, os
from PIL import Image
for name in sorted(glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '*.png'))):
    picture = Image.open(name)
    if picture.mode != 'P':
        picture.convert('RGB').quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(name)
