"""Run with python3 -B tests/test_app_icon.py from the repository root."""
import json
import struct
import unittest
from pathlib import Path


CATALOG = (Path(__file__).resolve().parents[1] / 'MedKitPlus'
           / 'Assets.xcassets' / 'AppIcon.appiconset')


class AppIconTests(unittest.TestCase):
    def test_ios_icon_dimensions(self):
        images = json.loads((CATALOG / 'Contents.json').read_text(encoding='utf-8'))['images']
        ios = [image for image in images if image.get('platform') == 'ios']
        self.assertTrue(any(not image.get('appearances') and image.get('filename')
                            for image in ios), 'Missing default iOS icon')
        for image in ios:
            name = image.get('filename')
            if not name:  # Xcode allows empty optional appearance slots.
                continue
            with self.subTest(filename=name):
                path = CATALOG / name
                self.assertEqual(path.parent, CATALOG)
                self.assertFalse(path.is_symlink())
                with path.open('rb') as stream:
                    header = stream.read(24)
                self.assertEqual(header[:16], b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR')
                width, height = struct.unpack('>II', header[16:])
                scale = int(image.get('scale', '1x').rstrip('x'))
                expected = tuple(float(n) * scale for n in image['size'].split('x'))
                self.assertEqual((width, height), expected)


if __name__ == '__main__':
    unittest.main()
