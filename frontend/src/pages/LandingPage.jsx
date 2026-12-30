import { Link } from 'react-router-dom';
import Ring from '../components/analyze/Ring';
import Scores from '../components/analyze/Scores';
import Logo from '../components/brand/Logo';
import { buttonClass } from '../components/common/Button';
import metrics from '../data/model-metrics.json';
import { useAuth } from '../hooks/useAuth';
import { percent } from '../lib/emotions';

// What the model really answers for public/demo/portrait.jpg
const BOX = { x: 182, y: 122, w: 168, h: 209 };
const SCORES = { neutral: 0.6306, angry: 0.134, sad: 0.1176, fear: 0.05, surprise: 0.0354, happy: 0.0299, disgust: 0.0024 };

const { labels, test_confusion: confusion, test_without_training_duplicates: unseen } = metrics;
const RIGHT = labels
  .map((label, i) => [label, confusion[i][i] / confusion[i].reduce((a, b) => a + b)])
  .sort((a, b) => b[1] - a[1]);

const STEPS = [
  ['portrait.jpg', 'Find the face', 'A detector looks for faces of any size, including small and tilted ones.', ''],
  ['face.jpg', 'Cut it out', 'Each face is cut out as a square. The rest of the photo is no longer needed.', ''],
  ['input.png', 'Score it', 'The model reads 48 by 48 grey pixels and scores seven expressions.', '[image-rendering:pixelated]'],
];

export default function LandingPage() {
  const { isAuthenticated, isLoading } = useAuth();
  return (
    <div className="mx-auto max-w-[90rem] px-4 pt-3 sm:px-8">
      <header className="flex items-center justify-between gap-6">
        <Logo />
        <nav aria-label="Main" className="flex font-semibold">
          <Link to="/insights" className="grid min-h-11 content-center px-3 hover:text-wax">Model</Link>
          <Link to={isAuthenticated ? '/history' : '/login'} className={`grid min-h-11 content-center px-3 hover:text-wax ${isLoading ? 'invisible' : ''}`}>
            {isAuthenticated ? 'History' : 'Sign in'}
          </Link>
        </nav>
      </header>

      <main>
        <section className="grid items-center gap-8 pt-8 pb-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-14">
          <div className="grid justify-items-start gap-6">
            <h1 className="text-[clamp(2.75rem,5vw,4.75rem)] leading-[0.95]">Read the expression on any face</h1>
            <p className="max-w-[42ch] text-xl">
              Give FaceSense a photo or a live camera. It rings every face it finds and scores each one across seven
              expressions.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to="/analyze" className={buttonClass()}>Analyze a photo</Link>
              <Link to="/analyze?sample" className={buttonClass('quiet')}>Try this portrait</Link>
            </div>
          </div>
          <div className="stage grid items-center gap-6 p-4 sm:grid-cols-[1.25fr_1fr] sm:p-6">
            <div className="relative">
              <img src="/demo/portrait.jpg" width="512" height="600" alt="Portrait of Rear Admiral Grace Hopper in uniform" className="w-full" />
              <Ring as="div" on box={BOX} width={512} height={600} />
            </div>
            <div className="dark grid gap-5 text-ink">
              <p>
                <b className="block text-4xl leading-none font-extrabold [font-stretch:75%]">Neutral</b>
                63% sure
              </p>
              <Scores scores={SCORES} />
            </div>
          </div>
        </section>

        <section className="pb-24">
          <h2 className="mb-8 text-4xl sm:text-5xl">What happens to a photo</h2>
          <ol className="grid gap-8 sm:grid-cols-3 sm:gap-5">
            {STEPS.map(([file, title, text, look]) => (
              <li key={file}>
                <img src={`/demo/${file}`} alt="" loading="lazy" className={`aspect-square w-full object-cover object-[50%_25%] ${look}`} />
                <h3 className="mt-4 text-xl font-bold">{title}</h3>
                <p className="mt-1 max-w-[40ch]">{text}</p>
              </li>
            ))}
          </ol>
          <p className="mt-10 max-w-[60ch] text-xl">Photos and video frames are then discarded. Only a face you choose to label is stored.</p>
        </section>

        <section className="stage dark mb-24 grid gap-10 p-6 text-ink sm:p-12 lg:grid-cols-2 lg:gap-20">
          <div className="grid content-start gap-5">
            <h2 className="text-4xl sm:text-5xl">Right about six times in ten</h2>
            <p className="max-w-[50ch] text-lg">
              On {unseen.n.toLocaleString('en')} test photos it had never seen, the model picked the labelled expression{' '}
              {percent(unseen.accuracy)} of the time. Happy and surprised faces are easy. Fear is missed more often than
              it is found.
            </p>
            <p className="max-w-[50ch] text-lg">
              It reads what a face shows, not what a person feels, so do not use it to judge anyone.
            </p>
            <Link to="/insights" className="link text-lg font-semibold">See every mistake it makes</Link>
          </div>
          <dl className="grid content-center gap-3">
            {RIGHT.map(([label, share]) => (
              <div key={label} className="best grid grid-cols-[5.5rem_1fr_3rem] items-center gap-3">
                <dt className="capitalize">{label}</dt>
                <dd className="col-span-2 grid grid-cols-subgrid items-center text-right tabular-nums">
                  <span className="bar" aria-hidden="true"><i style={{ '--value': share }} /></span>
                  {percent(share)}
                </dd>
              </div>
            ))}
            <p className="mt-2 text-sm text-soft">Share of each expression named correctly, on the full FER2013 test set</p>
          </dl>
        </section>

        <section className="grid gap-6 pb-24 lg:grid-cols-[1fr_1fr] lg:gap-20">
          <h2 className="text-4xl sm:text-5xl">Tell it when it is wrong</h2>
          <div className="grid justify-items-start gap-6 text-lg">
            <p className="max-w-[55ch]">
              Sign in and pick the label you would have given. An administrator checks every correction before it joins
              the training photos, and a retrained model replaces the current one only if it scores better.
            </p>
            <Link to={isAuthenticated ? '/analyze' : '/register'} className={buttonClass()}>
              {isAuthenticated ? 'Analyze a photo' : 'Create an account'}
            </Link>
          </div>
        </section>
      </main>

      <footer className="flex flex-wrap justify-between gap-x-8 gap-y-2 pb-10 text-soft">
        <p>
          Built by Mohamed Alaa. <a className="link" href="https://github.com/MohameedAlaa/FaceSense-AI">Source on GitHub</a>
        </p>
        <p>Portrait of Grace Hopper: US Navy, public domain</p>
      </footer>
    </div>
  );
}
