from collections import defaultdict
from decimal import Decimal
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Answer, AnswerChoice, PublishedVersion, Response
from app.schemas.results import Bucket, QuestionStats, Summary
from app.services.drafts import get_form
from app.services.results import snapshots, total

type Key = tuple[UUID, str]


def summary(db: Session, form_id: UUID) -> Summary:
    form = get_form(db, form_id)
    stats: dict[Key, QuestionStats] = {}
    buckets: dict[Key, dict[str, Bucket]] = defaultdict(dict)
    for draft in snapshots(db, form_id).values():
        for q in draft.questions:
            # Reusing an ID for a different type must not mix text with numbers.
            key: Key = (q.id, q.type)
            if key not in stats:
                stats[key] = QuestionStats(id=q.id, type=q.type, title=q.title)
            item = stats[key]
            item.multiple |= q.allow_multiple
            for choice in q.choices:
                buckets[key].setdefault(str(choice.id), Bucket(label=choice.label))
            if q.type == "yes_no":
                buckets[key] = {name: Bucket(label=name) for name in ("Yes", "No")}
            if q.rating_scale:
                item.scale = max(item.scale or 0, q.rating_scale)
                # Very large custom scales show only observed scores.
                if item.scale <= 100:
                    buckets[key] = {
                        str(i): Bucket(label=str(i)) for i in range(1, item.scale + 1)
                    }
                else:
                    buckets[key] = {}

    # Stream newest first. A multi-select contributes once to the denominator
    # and once to each option it selected.
    query = (
        select(Answer, AnswerChoice.choice_id)
        .join(Response, Response.id == Answer.response_id)
        .join(PublishedVersion, PublishedVersion.id == Response.published_version_id)
        .outerjoin(AnswerChoice, AnswerChoice.answer_id == Answer.id)
        .where(PublishedVersion.form_id == form_id)
        .order_by(Response.submitted_at.desc(), Response.id.desc(), Answer.id)
        .execution_options(yield_per=500)
    )
    previous = None
    sums: dict[Key, Decimal] = defaultdict(Decimal)
    for answer, choice_id in db.execute(query):
        key = (answer.question_id, answer.answer_type)
        item = stats[key]
        if previous != answer.id:
            item.count += 1
            previous = answer.id
        if choice_id is not None:
            buckets[key][str(choice_id)].count += 1
        elif answer.boolean_value is not None:
            buckets[key]["Yes" if answer.boolean_value else "No"].count += 1
        elif answer.text_value is not None:
            if len(item.recent) < 5:
                item.recent.append(answer.text_value)
        elif answer.rating_value is not None:
            label = str(answer.rating_value)
            buckets[key].setdefault(label, Bucket(label=label)).count += 1
            sums[key] += answer.rating_value
        elif answer.number_value is not None:
            n = answer.number_value
            sums[key] += Decimal(str(n))
            item.minimum = n if item.minimum is None else min(item.minimum, n)
            item.maximum = n if item.maximum is None else max(item.maximum, n)

    for key, item in stats.items():
        if key in sums:
            item.average = float(sums[key] / item.count)
        item.distribution = list(buckets[key].values())
        if item.type == "rating":
            item.distribution.sort(key=lambda bucket: int(bucket.label))
        if item.count:
            for bucket in item.distribution:
                bucket.percentage = round(100 * bucket.count / item.count, 2)
    return Summary(
        title=form.title, total=total(db, form_id), questions=list(stats.values())
    )
