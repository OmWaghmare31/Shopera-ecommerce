import { Link } from 'react-router-dom';
import { EmptyState } from '../components/StatusStates';
import { SearchIcon } from '../components/Icons';

export default function NotFound() {
  return (
    <div className="container page">
      <EmptyState
        icon={<SearchIcon />}
        title="We couldn't find that page"
        message="The link may be broken or the page may have moved."
        action={
          <Link to="/" className="btn btn-primary">
            Go to homepage
          </Link>
        }
      />
    </div>
  );
}
