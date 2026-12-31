import re
KEEP={'TV','AI','OK','UFO','DVD','HD','USA','ID','DJ','VIP','II','III','NASA','DMV'}
STRETCH=[(r'\bra+r\b','rawr'),(r'\bwhe{2,}\b','whee'),(r'\bro{2,}w\b','row'),(r'\bar{2,}\b','arr'),(r'\bm{2,}ph\b','mmph'),(r'\bba{2,}-o{2,}\b','baa, ooh'),(r'\bla{2,}\b','la'),(r'\bno{2,}\b','no'),(r'\bm{3,}\b','mmm'),(r'\blo{2,}ng\b','long'),(r'\bawo{2,}\b','awoo'),(r'\bhello{2,}\b','hellooo')]
def prep(t):
    """Turn a script line into what should be SAID: no stage directions, shouted words as words, stretched words as words."""
    t=re.sub(r'\([^)]*\)','',t);t=re.sub(r'\*[^*]*\*','',t).strip()
    if not t or re.fullmatch(r'[.\s…!?]+',t):return ''
    t=t.replace('—',', ').replace('–',', ').replace('"','').replace('“','').replace('”','').replace('…','...')
    t=re.sub(r"\b[A-Z][A-Z']*[A-Z]\b",lambda m:m.group(0) if m.group(0) in KEEP else m.group(0).lower(),t)
    for a,b in STRETCH:t=re.sub(a,b,t,flags=re.I)
    t=re.sub(r'([A-Za-z])\1{2,}',r'\1\1',t)
    t=t.replace('7-B','seven B')
    t=re.sub(r'^[.\s]+','',t)
    t=re.sub(r'\s+',' ',t).replace(' ,',',')
    t=re.sub(r'(^|(?<!\.)[.!?]\s+)([a-z])',lambda m:m.group(1)+m.group(2).upper(),t)
    return t.strip()
if __name__=='__main__':
    for s in ['RAAAAAR!','That is NOT corn. DON\'T.','...forty-five. Forty-six.','(typing) El Jaguar... is the... hero.','Wheee! We are going to be in a movie!','THE CORN. IS. GONE.','I will make it looooong.','Is that on TV? OK.','(to the rake) "RING FOR JAGUAR."','*GASP*','...']:print(repr(s),'->',repr(prep(s)))
