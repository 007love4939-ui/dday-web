from PIL import Image
import glob
files=sorted(glob.glob('qa/results/*24-*.png'))
frames=[Image.open(p).convert('RGB') for p in files]
[m.thumbnail((570,310)) for m in frames]
sheet=Image.new('RGB',(1140,310*((len(frames)+1)//2)))
[sheet.paste(m,(i%2*570,i//2*310)) for i,m in enumerate(frames)]
sheet.save('qa/results/review.jpg',quality=87)
