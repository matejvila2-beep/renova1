package authemail

import (
 "bytes"
 "encoding/json"
 "html"
 "html/template"
 "net/url"
 "os"
 "path/filepath"
 "regexp"
 "strings"
 "testing"
)

func TestTemplates(t *testing.T) {
 dir := filepath.Join("..", "..", "supabase", "templates")
 subjectsBytes, err := os.ReadFile(filepath.Join(dir, "subjects.hr.json"))
 if err != nil { t.Fatal(err) }
 var subjects map[string]string
 if err := json.Unmarshal(subjectsBytes, &subjects); err != nil { t.Fatal(err) }
 if len(subjects) != 2 || subjects["confirmation"] == subjects["recovery"] { t.Fatal("expected two distinct subjects") }

 for _, test := range []struct{ file, kind, next, label string } {
  {"confirmation", "signup", "/novi-projekt?grad=Osijek&prostor=Kupaonica", "Potvrdi e-mail adresu"},
  {"recovery", "recovery", "/reset-lozinke", "Postavi novu lozinku"},
 } {
  t.Run(test.file, func(t *testing.T) {
   data, err := os.ReadFile(filepath.Join(dir, test.file+".hr.html"))
   if err != nil { t.Fatal(err) }
   source := string(data)
   if strings.Count(source, "{{ .ConfirmationURL }}") != 1 || strings.Count(source, "{{") != 1 { t.Fatal("expected exactly one native Auth variable") }
   if !strings.Contains(source, "lang=\"hr\"") || !strings.Contains(source, "<h1") ||
    !strings.Contains(source, "u istom pregledniku") || !strings.Contains(source, "zanemarite ovu poruku") {
    t.Fatal("missing accessible language or safe user instructions")
   }
   if len(subjects[test.file]) == 0 || strings.ContainsAny(subjects[test.file], "\r\n{}") { t.Fatal("invalid subject") }
   if regexp.MustCompile("(?i)<(?:img|script|iframe|form|link)\\b|\\b(?:src|action)\\s*=").MatchString(source) { t.Fatal("external or interactive content") }

   tmpl, err := template.New(test.file).Parse(source)
   if err != nil { t.Fatal(err) }
   redirect := "https://renova.example.test/auth/callback?next="+url.QueryEscape(test.next)
   native := "https://auth.example.test/auth/v1/verify?token=fixture-only&type="+test.kind+"&redirect_to="+url.QueryEscape(redirect)
   render := func(value string) string {
    var rendered bytes.Buffer
    if err := tmpl.Execute(&rendered, struct { ConfirmationURL string }{ value }); err != nil { t.Fatal(err) }
    return rendered.String()
   }
   out := render(native)
   links := regexp.MustCompile("href=\"([^\"]+)\"[^>]*>([^<]+)<").FindAllStringSubmatch(out, -1)
   if len(links) != 1 || links[0][2] != test.label || html.UnescapeString(links[0][1]) != native || !strings.Contains(links[0][1], "&amp;") {
    t.Fatal("render changed the auth URL or link label")
   }
   parsed, err := url.Parse(html.UnescapeString(links[0][1]))
   if err != nil || parsed.Query().Get("redirect_to") != redirect { t.Fatal("redirect query damaged") }
   if !strings.Contains(render("javascript:alert(1)"), "href=\"#ZgotmplZ\"") { t.Fatal("expected contextual URL filtering") }
  })
 }
}
