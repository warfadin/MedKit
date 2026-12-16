"""Validate the shared app scheme on macOS without building or signing."""
import json
from pathlib import Path
import subprocess
import unittest
import xml.etree.ElementTree as ET


PROJECT = Path(__file__).resolve().parents[1] / 'MedKitPlus.xcodeproj'
SCHEME = PROJECT / 'xcshareddata/xcschemes/MedkitPlus.xcscheme'


class SharedSchemeTest(unittest.TestCase):
    def test_app_references(self):
        project = json.loads(subprocess.check_output([
            '/usr/bin/plutil', '-convert', 'json', '-o', '-',
            str(PROJECT / 'project.pbxproj'),
        ]))
        objects = project['objects']
        targets = objects[project['rootObject']]['targets']
        scheme = ET.parse(SCHEME)
        for action in ('BuildAction', 'LaunchAction', 'ProfileAction'):
            with self.subTest(action=action):
                refs = scheme.findall(f'./{action}//BuildableReference')
                apps = [r for r in refs if r.get('BuildableName', '').endswith('.app')]
                self.assertTrue(apps, 'Missing app reference')
                for ref in apps:
                    self.assertEqual(ref.get('ReferencedContainer'), f'container:{PROJECT.name}')
                    key = ref.get('BlueprintIdentifier')
                    self.assertIn(key, targets)
                    target = objects[key]
                    self.assertEqual(target['isa'], 'PBXNativeTarget')
                    self.assertEqual(ref.get('BlueprintName'), target['name'])
                    product = objects[target['productReference']]
                    self.assertEqual(ref.get('BuildableName'), product['path'])


if __name__ == '__main__':
    unittest.main()
