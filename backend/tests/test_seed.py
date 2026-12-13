from sqlalchemy import func, select, text

from app.models import Answer, AnswerChoice, Form, PublishedVersion, Response, User
from app.seed import seed
from app.services.snapshot import snapshot_form


def test_seed_idempotent(seeded):
    ids = set(seeded.scalars(select(Response.id)))
    assert not seed(seeded)
    seeded.commit()
    assert len(ids) == 30
    assert set(seeded.scalars(select(Response.id))) == ids
    assert seeded.scalar(select(func.count()).select_from(User)) == 1
    assert seeded.scalar(select(func.count()).select_from(Form)) == 3
    assert not seeded.execute(text("PRAGMA foreign_key_check")).all()


def test_existing_creator_skips_seed(db):
    db.add(User(name="Existing", email="existing@example.com"))
    db.commit()
    assert not seed(db)
    assert db.scalar(select(Form.id)) is None


def test_seed_rollback(db):
    assert seed(db)
    db.rollback()
    assert db.scalar(select(User.id)) is None
    assert db.scalar(select(Response.id)) is None


def test_form_contents(seeded):
    forms = list(seeded.scalars(select(Form).where(Form.is_published)))
    assert len(forms) == 2
    draft = seeded.scalar(select(Form).where(~Form.is_published))
    assert draft.slug is None
    assert (
        seeded.scalar(
            select(PublishedVersion.id).where(PublishedVersion.form_id == draft.id)
        )
        is None
    )
    types = set()
    for form in forms:
        assert form.slug
        version = seeded.scalars(
            select(PublishedVersion).where(PublishedVersion.form_id == form.id)
        ).one()
        assert version.snapshot == snapshot_form(seeded, form)
        assert "owner_id" not in version.snapshot
        questions = {q["id"]: q for q in version.snapshot["questions"]}
        types.update(q["type"] for q in questions.values())
        responses = list(
            seeded.scalars(
                select(Response).where(Response.published_version_id == version.id)
            )
        )
        assert len(responses) == 15
        for response in responses:
            assert response.submitted_at >= version.published_at
            answers = list(
                seeded.scalars(select(Answer).where(Answer.response_id == response.id))
            )
            required = {q["id"] for q in questions.values() if q["required"]}
            assert required <= {str(a.question_id) for a in answers}
            for answer in answers:
                question = questions[str(answer.question_id)]
                assert question["type"] == answer.answer_type
                if question["choices"]:
                    selected = list(
                        seeded.scalars(
                            select(AnswerChoice.choice_id).where(
                                AnswerChoice.answer_id == answer.id
                            )
                        )
                    )
                    assert selected
                    assert {str(c) for c in selected} <= {
                        c["id"] for c in question["choices"]
                    }
                    assert question["allow_multiple"] or len(selected) == 1
    assert types == {
        "short_text",
        "long_text",
        "number",
        "dropdown",
        "rating",
        "yes_no",
        "multiple_choice",
        "email",
    }
