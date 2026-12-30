function legacy(){
if(/^#(models|pricing|saved|publishers|publisher|compare|detail|history|sources)(\/|$)/.test(location.hash)){
 location.replace('/ai'+location.hash)
}

}
window.addEventListener("hashchange",legacy)
legacy()
