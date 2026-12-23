PRAGMA foreign_keys = ON;
CREATE TABLE books(book TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL, pages INTEGER NOT NULL CHECK(pages>0));
CREATE TABLE loans(loan TEXT PRIMARY KEY NOT NULL, book TEXT NOT NULL REFERENCES books(book), days INTEGER CHECK(days>=0));
-- data
INSERT INTO books VALUES ('B1','星の庭',80),('B2','森の地図',120),('B3','海の手紙',160),('B4','夜の鉄道',200);
INSERT INTO loans VALUES ('L01','B1',2),('L02','B2',3),('L03','B3',5),('L04','B4',6),('L05','B1',3),('L06','B2',4),('L07','B3',4),('L08','B4',7),('L09','B1',30),('L10','B2',NULL);
-- query
SELECT b.book, b.title, COUNT(*) AS loans,
       COUNT(l.days) AS known, SUM(l.days) AS total
FROM loans AS l JOIN books AS b ON l.book=b.book
WHERE b.book='B2'
GROUP BY b.book, b.title;
