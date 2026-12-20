from pathlib import Path
import sys
root=Path(sys.argv[1])
print('!macro ClearFiles folder')
for p in sorted(root.rglob('*'), key=lambda p:-len(p.parts)):
    relative=str(p.relative_to(root)).replace('/','\\')
    print(('RMDir' if p.is_dir() else 'Delete')+' "$INSTDIR\\${folder}\\'+relative+'"')
print('RMDir "$INSTDIR\\${folder}"')
print('!macroend')
