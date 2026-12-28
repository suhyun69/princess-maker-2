/** 돌아온 말. 새로 나올 때마다 화면 낭독기가 읽는다. */
export default function Said({ who, text }: { who?: string; text: string | null }) {
  return <div role="status">{text && <blockquote className="said">{who && <b>{who}</b>}<p>{text}</p></blockquote>}</div>;
}
