// Het knopje linksonder: een venster met uitleg en links naar de handleiding en contact.
'use strict';
// "Mail sturen" gaat via api/mail.php op de server: het adres staat in de config daar, niet in de broncode
const MAIL_URL = 'https://warmtepomptekentafel.nl/api/mail.php';
const REPO_URL = 'https://github.com/MellotronScratch/warmteverlies-tekentafel';

function aboutHtml() {
  const ext = 'target="_blank" rel="noopener"';
  return `<div class="about-in">
    <h2 id="about-h">${tt('Warmtepomp Tekentafel')}</h2>
    <p>Teken je huis en bereken per ruimte het warmteverlies, de afgifte van radiatoren en vloerverwarming, en welke warmtepomp past. Je projecten blijven in je eigen browser.</p>
    <p>Ik rekende het warmteverlies van mijn eigen huis eerst uit in Excel en AutoCAD, en miste een gratis tool die tekenen en rekenen samen doet. Daarom heb ik de Warmtepomp Tekentafel gebouwd met AI. De app is gratis, zonder account, en de broncode staat open op GitHub. <a href="https://warmtepomptekentafel.nl/handleiding/#waarom-deze-tool" target="_blank" rel="noopener">Waarom deze tool</a></p>
    <p class="note">De berekening is een vereenvoudigde versie van NEN-EN 12831 en ISSO 51. Goed om te vergelijken en je huis te leren kennen, maar geen vervanging van een berekening door een installateur.</p>
    <div class="about-links">
      <a class="linkrow" href="https://warmtepomptekentafel.nl/handleiding/" ${ext}><span>${tt('Handleiding')}</span><span>${tt('warmtepomptekentafel.nl')}</span></a>
      <a class="linkrow" href="${REPO_URL}/issues" ${ext}><span>${tt('Fout melden of idee delen')}</span><span>${tt('GitHub')}</span></a>
      <a class="linkrow" href="${MAIL_URL}"><span>${tt('Mail sturen')}</span><span>${tt('e-mail')}</span></a>
    </div>
    <div class="row"><button class="btn" id="about-close">${tt('Sluiten')}</button></div>
  </div>`;
}

$('tool-about').onclick = () => {
  const d = $('about');
  d.innerHTML = aboutHtml();
  $('about-close').onclick = () => d.close();
  d.showModal();
  track('over');
};
// a click on the dark backdrop closes the window too
$('about').addEventListener('click', e => {
  if (e.target === e.currentTarget) e.currentTarget.close();
});
