"""Fictional examples. Each row follows the order of its form's questions."""

from dataclasses import dataclass


@dataclass(frozen=True)
class Prompt:
    kind: str
    title: str
    choices: tuple[str, ...] = ()
    required: bool = True


feedback = [
    Prompt("short_text", "What is your name?"),
    Prompt("email", "What is your email address?"),
    Prompt("rating", "How would you rate your experience?"),
    Prompt(
        "multiple_choice",
        "Which features have you used?",
        ("Builder", "Reports", "Templates"),
    ),
    Prompt("yes_no", "Would you recommend us?"),
    Prompt("long_text", "What could we improve?", required=False),
]

event = [
    Prompt("short_text", "What is your full name?"),
    Prompt("email", "Where should we send your confirmation?"),
    Prompt(
        "dropdown",
        "Where are you travelling from?",
        ("Delhi", "Chandigarh", "Jaipur", "Noida", "Gurugram"),
    ),
    Prompt("number", "How many people are attending?"),
    Prompt(
        "multiple_choice",
        "Which sessions interest you?",
        ("Design", "Python", "Product"),
    ),
    Prompt("yes_no", "Do you require special assistance?"),
    Prompt("long_text", "Any additional requirements?", required=False),
]

draft = [
    Prompt("short_text", "Which team are you on?"),
    Prompt("rating", "How supported do you feel at work?"),
    Prompt("long_text", "What would make your working day easier?", required=False),
]

# Name, rating, features, recommendation, optional comment
feedback_rows = [
    (
        "Asha Rao",
        5,
        ["Builder", "Templates"],
        True,
        "More templates for schools, please.",
    ),
    ("Dev Mehta", 4, ["Reports"], True, "Let me compare two months."),
    ("Kavya Sen", 3, ["Builder"], False, "I had trouble finding the preview."),
    ("Sam Gill", 5, ["Templates"], True, None),
    ("Meera Shah", 4, ["Builder", "Reports"], True, "I'd love a weekly digest."),
    ("Rehan Ali", 2, ["Reports"], False, "The table was hard to read on my phone."),
    (
        "Riya Das",
        5,
        ["Builder", "Reports", "Templates"],
        True,
        "Keep the keyboard shortcuts!",
    ),
    ("Noor Bedi", 1, ["Builder"], False, "My connection dropped while editing."),
    ("Vik Singh", 4, ["Templates", "Reports"], True, None),
    ("Anya Roy", 3, ["Builder", "Templates"], True, "Add an undo button."),
    ("Ravi Kumar", 5, ["Reports"], True, "The rating breakdown helped our team."),
    ("Aman Jain", 2, ["Builder"], False, "Please simplify the settings."),
    ("Nina Paul", 4, ["Templates"], True, "I'd use more event layouts."),
    ("Ira Bose", 5, ["Builder", "Reports"], True, None),
    ("Neil Nair", 4, ["Builder"], True, "Could you add a print view?"),
]

# Name, city, group size, sessions, assistance, optional note
event_rows = [
    ("Nav Kaur", "Delhi", 2, ["Design"], False, "Two vegetarian lunches."),
    ("Yash Gupta", "Noida", 1, ["Python", "Product"], False, None),
    ("Leena Verma", "Jaipur", 3, ["Product"], True, "Step-free seating, please."),
    ("Anil Das", "Gurugram", 1, ["Design", "Product"], False, None),
    ("Ishita Jain", "Delhi", 4, ["Python"], False, "We will arrive after lunch."),
    (
        "Veer Sethi",
        "Chandigarh",
        2,
        ["Python", "Design"],
        True,
        "Please reserve aisle seats.",
    ),
    ("Mayra Raj", "Jaipur", 1, ["Design"], False, None),
    ("Tara Sen", "Delhi", 2, ["Product"], False, "Can we collect badges early?"),
    ("Nitin Rao", "Noida", 5, ["Design", "Python", "Product"], False, None),
    ("Om Joshi", "Delhi", 1, ["Python"], False, "Need a charging point."),
    ("Aarti Lal", "Gurugram", 2, ["Design", "Product"], False, None),
    ("Kabir Anand", "Chandigarh", 3, ["Python", "Product"], False, "One vegan meal."),
    (
        "Simran Gill",
        "Chandigarh",
        1,
        ["Design"],
        True,
        "Please share the accessible entrance location.",
    ),
    ("Pia Shah", "Noida", 2, ["Product"], False, None),
    (
        "Manav Malik",
        "Delhi",
        1,
        ["Python", "Design"],
        False,
        "Please send the workshop prerequisites.",
    ),
]
