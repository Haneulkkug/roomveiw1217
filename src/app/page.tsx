import { SceneCaption, SceneMenu, SceneSelection } from './exhibition/scene-selection';
import { Viewer } from './exhibition/viewer';

export default function Home() {
  return <>
    <SceneSelection>
    <main className="exhibition page-width">
      <section className="exhibition-copy" aria-labelledby="exhibition-title">
        <p className="exhibition-number"><span /> 전시 01 <b>/</b> 공간 기록</p>
        <p className="exhibition-author">프란츠 카프카</p>
        <h1 id="exhibition-title">변신</h1>
        <p className="exhibition-original" lang="de">Die Verwandlung</p>
        <div className="exhibition-description">
          <p className="section-label">첫 번째 방</p>
          <h2>그레고르 잠자의 침실</h2>
          <SceneCaption />
        </div>
        <dl className="exhibition-record"><dt>원작 발표</dt><dd>1915</dd><dt>전시 공간</dt><dd>잠자 가족의 집</dd></dl>
        <SceneMenu />
      </section>
      <Viewer />
    </main>
    </SceneSelection>
    <footer className="site-footer page-width"><span>문학 공간 아카이브</span><span>공간 기록 <b>01</b> <span className="footer-divider" /> 그레고르 잠자의 침실</span></footer>
  </>;
}
